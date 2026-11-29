const mongoose = require("mongoose");

const User = require("../models/UserModel");

const PaperHolding = require(
  "../models/PaperHoldingModel"
);

const PaperOrder = require(
  "../models/PaperOrderModel"
);

const {
  SUPPORTED_SYMBOLS,
} = require("../models/WatchlistModel");

const {
  getMarketData,
} = require("../services/marketService");

// Trading configuration

const MAX_QUANTITY = 10000;

const MAX_MONEY_PAISE = 1000000000000;

const OPEN_QUOTE_MAX_AGE =
  30 * 60 * 1000;

const CLOSED_QUOTE_MAX_AGE =
  7 * 24 * 60 * 60 * 1000;

const SUPPORTED_MARKET_STATES = [
  "REGULAR",
  "CLOSED",
  "PRE",
  "PREPRE",
  "POST",
  "POSTPOST",
];

// Application error

const tradingError = (message, statusCode) => {
  const error = new Error(message);

  error.statusCode = statusCode;

  return error;
};

// Validate order request

const validateOrder = (body) => {
  const symbol =
    typeof body?.symbol === "string"
      ? body.symbol.trim().toUpperCase()
      : "";

  const side =
    typeof body?.side === "string"
      ? body.side.trim().toUpperCase()
      : "";

  const quantity = body?.quantity;

  const requestId = body?.requestId;

  if (!SUPPORTED_SYMBOLS.includes(symbol)) {
    throw tradingError(
      "Stock is not supported",
      400
    );
  }

  if (!["BUY", "SELL"].includes(side)) {
    throw tradingError(
      "Invalid order side",
      400
    );
  }

  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_QUANTITY
  ) {
    throw tradingError(
      `Quantity must be between 1 and ${MAX_QUANTITY}`,
      400
    );
  }

  if (
    typeof requestId !== "string" ||
    !/^[a-zA-Z0-9_-]{8,80}$/.test(requestId)
  ) {
    throw tradingError(
      "A valid request ID is required",
      400
    );
  }

  return {
    symbol,
    side,
    quantity,
    requestId,
  };
};

// Retrieve execution price from market provider

const getExecutionQuote = async (symbol) => {
  let marketData;

  try {
    marketData = await getMarketData();
  } catch {
    throw tradingError(
      "Market prices are currently unavailable",
      503
    );
  }

  const quote = marketData.stocks.find(
    (stock) => stock.symbol === symbol
  );

  if (
    !quote ||
    !Number.isFinite(quote.price) ||
    quote.price <= 0 ||
    quote.currency !== "INR" ||
    quote.exchange !== "NSE"
  ) {
    throw tradingError(
      "A valid stock price is unavailable",
      503
    );
  }

  if (
    !SUPPORTED_MARKET_STATES.includes(
      quote.marketState
    )
  ) {
    throw tradingError(
      "Market status is currently unknown",
      503
    );
  }

  if (!quote.lastUpdated) {
    throw tradingError(
      "Stock quote timestamp is unavailable",
      503
    );
  }

  const quoteTime = new Date(
    quote.lastUpdated
  );

  const quoteAge =
    Date.now() - quoteTime.getTime();

  const maximumAge =
    quote.marketState === "REGULAR"
      ? OPEN_QUOTE_MAX_AGE
      : CLOSED_QUOTE_MAX_AGE;

  if (
    !Number.isFinite(quoteAge) ||
    quoteAge < -60000 ||
    quoteAge > maximumAge
  ) {
    throw tradingError(
      "Market quote is too old for simulated execution",
      503
    );
  }

  const pricePaise = Math.round(
    quote.price * 100
  );

  if (
    !Number.isSafeInteger(pricePaise) ||
    pricePaise <= 0
  ) {
    throw tradingError(
      "Invalid execution price",
      503
    );
  }

  return {
    symbol: quote.symbol,
    company: quote.name,
    exchange: quote.exchange,
    pricePaise,
    quoteTime,
    marketState: quote.marketState,
    source: marketData.source,
  };
};

// Verify repeated requests

const verifyExistingOrder = (
  existingOrder,
  order
) => {
  if (
    existingOrder.symbol !== order.symbol ||
    existingOrder.side !== order.side ||
    existingOrder.quantity !== order.quantity
  ) {
    throw tradingError(
      "Request ID has already been used for another order",
      409
    );
  }

  return existingOrder;
};

// Calculate proportional acquisition cost

const calculateSoldCost = (
  costBasisPaise,
  quantitySold,
  totalQuantity
) => {
  return Number(
    (
      BigInt(costBasisPaise) *
      BigInt(quantitySold)
    ) / BigInt(totalQuantity)
  );
};

// Execute simulated BUY or SELL order

const PlaceOrder = async (req, res) => {
  try {
    const userId = req.user._id;

    const order = validateOrder(req.body);

    // Return an already completed request

    const existingOrder =
      await PaperOrder.findOne({
        userId,
        requestId: order.requestId,
      }).lean();

    if (existingOrder) {
      verifyExistingOrder(
        existingOrder,
        order
      );

      return res.status(200).json({
        success: true,
        message: "Order already executed",
        duplicate: true,
        order: existingOrder,
      });
    }

    // Retrieve price securely from backend

    const quote = await getExecutionQuote(
      order.symbol
    );

    const totalPaise =
      quote.pricePaise * order.quantity;

    if (
      !Number.isSafeInteger(totalPaise) ||
      totalPaise > MAX_MONEY_PAISE
    ) {
      throw tradingError(
        "Order value exceeds supported limit",
        400
      );
    }

    let executedOrder;

    let duplicate = false;

    // Start atomic MongoDB transaction

    try {
      await mongoose.connection.transaction(
        async (session) => {
          duplicate = false;

          // Check idempotency inside transaction

          const previousOrder =
            await PaperOrder.findOne({
              userId,
              requestId: order.requestId,
            }).session(session);

          if (previousOrder) {
            executedOrder =
              verifyExistingOrder(
                previousOrder,
                order
              );

            duplicate = true;

            return;
          }

          const isBuy =
            order.side === "BUY";

          const balanceChange =
            isBuy
              ? -totalPaise
              : totalPaise;

          // Update balance atomically.
          // Concurrent trades for the same user
          // cannot independently spend the same cash.

          const updatedUser =
            await User.findOneAndUpdate(
              {
                _id: userId,
                isEmailVerified: true,

                virtualBalancePaise: {
                  $gte: isBuy
                    ? totalPaise
                    : 0,

                  $lte: isBuy
                    ? MAX_MONEY_PAISE
                    : MAX_MONEY_PAISE -
                      totalPaise,
                },
              },

              {
                $inc: {
                  virtualBalancePaise:
                    balanceChange,
                },
              },

              {
                new: true,
                session,
              }
            );

          if (!updatedUser) {
            throw tradingError(
              isBuy
                ? "Insufficient virtual funds or account unavailable"
                : "Account balance cannot be updated",
              409
            );
          }

          const holding =
            await PaperHolding.findOne({
              userId,
              symbol: order.symbol,
              exchange: quote.exchange,
            }).session(session);

          let realizedPnlPaise = null;

          // BUY order

          if (isBuy) {
            if (holding) {
              const newQuantity =
                holding.quantity +
                order.quantity;

              const newCost =
                holding.costBasisPaise +
                totalPaise;

              if (
                !Number.isSafeInteger(
                  newQuantity
                ) ||
                !Number.isSafeInteger(
                  newCost
                ) ||
                newCost > MAX_MONEY_PAISE
              ) {
                throw tradingError(
                  "Holding limit exceeded",
                  409
                );
              }

              holding.quantity =
                newQuantity;

              holding.costBasisPaise =
                newCost;

              await holding.save({
                session,
              });

            } else {
              await PaperHolding.create(
                [
                  {
                    userId,

                    symbol: order.symbol,

                    exchange: quote.exchange,

                    quantity: order.quantity,

                    costBasisPaise:
                      totalPaise,
                  },
                ],
                {
                  session,
                }
              );
            }

          } else {
            // SELL order

            if (
              !holding ||
              holding.quantity <
                order.quantity
            ) {
              throw tradingError(
                "Insufficient shares to sell",
                409
              );
            }

            const soldCost =
              calculateSoldCost(
                holding.costBasisPaise,
                order.quantity,
                holding.quantity
              );

            realizedPnlPaise =
              totalPaise - soldCost;

            holding.quantity -=
              order.quantity;

            holding.costBasisPaise -=
              soldCost;

            if (holding.quantity === 0) {
              await PaperHolding.deleteOne(
                {
                  _id: holding._id,
                },
                {
                  session,
                }
              );

            } else {
              await holding.save({
                session,
              });
            }
          }

          // Record completed paper order

          const [newOrder] =
            await PaperOrder.create(
              [
                {
                  userId,

                  requestId:
                    order.requestId,

                  symbol: order.symbol,

                  company: quote.company,

                  exchange: quote.exchange,

                  side: order.side,

                  quantity: order.quantity,

                  pricePaise:
                    quote.pricePaise,

                  totalPaise,

                  feesPaise: 0,

                  realizedPnlPaise,

                  balanceAfterPaise:
                    updatedUser.virtualBalancePaise,

                  quoteSource: quote.source,

                  quoteTime: quote.quoteTime,

                  quoteMarketState:
                    quote.marketState,
                },
              ],
              {
                session,
              }
            );

          executedOrder = newOrder;
        }
      );

    } catch (error) {
      // Handle a concurrent duplicate request

      if (error.code !== 11000) {
        throw error;
      }

      const previousOrder =
        await PaperOrder.findOne({
          userId,
          requestId: order.requestId,
        }).lean();

      if (!previousOrder) {
        throw error;
      }

      executedOrder = verifyExistingOrder(
        previousOrder,
        order
      );

      duplicate = true;
    }

    return res.status(
      duplicate ? 200 : 201
    ).json({
      success: true,

      message: duplicate
        ? "Order already executed"
        : "Paper order executed successfully",

      duplicate,

      order: executedOrder,
    });

  } catch (error) {
    console.error(
      "Paper trading error:",
      error.message
    );

    const statusCode =
      error.statusCode || 500;

    return res.status(statusCode).json({
      success: false,

      message: error.statusCode
        ? error.message
        : "Unable to confirm order execution. Retry using the same request ID.",
    });
  }
};

// Retrieve current virtual funds and holdings

const GetTradingAccount = async (req, res) => {
  try {
    const userId = req.user._id;

    let account;

    await mongoose.connection.transaction(
      async (session) => {
        const user = await User.findOne({
          _id: userId,
          isEmailVerified: true,
        })
          .select("virtualBalancePaise")
          .session(session)
          .lean();

        if (!user) {
          throw tradingError(
            "Account unavailable",
            401
          );
        }

        const holdings =
          await PaperHolding.find({
            userId,
          })
            .select("-userId -__v")
            .sort({ symbol: 1 })
            .session(session)
            .lean();

        account = {
          virtualBalancePaise:
            user.virtualBalancePaise,

          virtualBalance:
            user.virtualBalancePaise / 100,

          holdings,
        };
      },

      {
        readConcern: {
          level: "snapshot",
        },
      }
    );

    return res.status(200).json({
      success: true,

      executionMode: "PAPER",

      ...account,
    });

  } catch (error) {
    console.error(
      "Trading account error:",
      error.message
    );

    return res.status(
      error.statusCode || 500
    ).json({
      success: false,

      message: error.statusCode
        ? error.message
        : "Unable to retrieve trading account",
    });
  }
};

// Retrieve completed order history

const GetPaperOrders = async (req, res) => {
  try {
    const orders = await PaperOrder.find({
      userId: req.user._id,
    })
      .select("-userId -__v")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      orders,
    });

  } catch (error) {
    console.error(
      "Order history error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve orders",
    });
  }
};

module.exports = {
  PlaceOrder,
  GetTradingAccount,
  GetPaperOrders,
};