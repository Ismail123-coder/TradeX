import React from "react";

const INITIAL_BALANCE_PAISE = 100000000;

// Convert paise into rupees

const formatCurrency = (paise) =>
  Number.isSafeInteger(paise)
    ? (paise / 100).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

// Format percentage return

const formatPercent = (value) =>
  Number.isFinite(value)
    ? `${value > 0 ? "+" : ""}${value.toFixed(2)}%`
    : "—";

// Profit and loss colors

const getPnlColor = (value) =>
  Number.isSafeInteger(value)
    ? value >= 0
      ? "positive"
      : "negative"
    : "text-muted";

function PortfolioOverview({
  account,
  stocks = [],
  accountLoading,
  marketLoading,
}) {
  // Actual available virtual cash

  const virtualBalancePaise =
    account?.virtualBalancePaise ?? null;

  // Acquisition cost of current holdings

  const investedValuePaise = account
    ? account.holdings.reduce(
        (total, holding) =>
          total + holding.costBasisPaise,
        0
      )
    : null;

  // Calculate market value of each holding

  const holdingValues = (account?.holdings || []).map(
    (holding) => {
      const quote = stocks.find(
        (stock) =>
          stock.symbol === holding.symbol &&
          stock.exchange === holding.exchange
      );

      if (
        !Number.isFinite(quote?.price) ||
        quote.price <= 0 ||
        quote.currency !== "INR"
      ) {
        return null;
      }

      const pricePaise =
        Math.round(quote.price * 100);

      const valuePaise =
        pricePaise * holding.quantity;

      return Number.isSafeInteger(valuePaise) &&
        valuePaise > 0
        ? valuePaise
        : null;
    }
  );

  // Check whether all holdings have valid market prices

  const hasCompleteValuation =
    account !== null &&
    holdingValues.every(
      (value) => Number.isSafeInteger(value)
    );

  // Current market value of holdings

  const currentHoldingsValuePaise =
    hasCompleteValuation
      ? holdingValues.reduce(
          (total, value) => total + value,
          0
        )
      : null;

  // Total account value

  const portfolioValuePaise =
    Number.isSafeInteger(virtualBalancePaise) &&
    Number.isSafeInteger(currentHoldingsValuePaise)
      ? virtualBalancePaise +
        currentHoldingsValuePaise
      : null;

  // Unrealized profit and loss

  const unrealizedPnlPaise =
    Number.isSafeInteger(currentHoldingsValuePaise) &&
    Number.isSafeInteger(investedValuePaise)
      ? currentHoldingsValuePaise -
        investedValuePaise
      : null;

  // Lifetime realized profit and loss

  const realizedPnlPaise =
    Number.isSafeInteger(virtualBalancePaise) &&
    Number.isSafeInteger(investedValuePaise)
      ? virtualBalancePaise +
        investedValuePaise -
        INITIAL_BALANCE_PAISE
      : null;

  // Overall account profit and loss

  const overallPnlPaise =
    Number.isSafeInteger(portfolioValuePaise)
      ? portfolioValuePaise -
        INITIAL_BALANCE_PAISE
      : null;

  // Overall account return percentage

  const overallReturn =
    Number.isSafeInteger(overallPnlPaise)
      ? (
          overallPnlPaise /
          INITIAL_BALANCE_PAISE
        ) * 100
      : null;

  // Dashboard portfolio cards

  const portfolioData = [
    {
      title: "PORTFOLIO VALUE",
      value: portfolioValuePaise,
      description: "Virtual cash + current holdings value",
      color: "portfolio-highlight",
    },
    {
      title: "AVAILABLE VIRTUAL FUNDS",
      value: virtualBalancePaise,
      description: "Available for paper trading",
    },
    {
      title: "OVERALL P&L",
      value: overallPnlPaise,
      description:
        `Account return: ${formatPercent(overallReturn)}`,
      color: getPnlColor(overallPnlPaise),
    },
    {
      title: "INVESTED VALUE",
      value: investedValuePaise,
      description: "Acquisition cost of current holdings",
    },
    {
      title: "REALIZED P&L",
      value: realizedPnlPaise,
      description: "Lifetime booked profit or loss",
      color: getPnlColor(realizedPnlPaise),
    },
    {
      title: "UNREALIZED P&L",
      value: unrealizedPnlPaise,
      description: "Profit or loss on open holdings",
      color: getPnlColor(unrealizedPnlPaise),
    },
  ];

  const unavailableCount = holdingValues.filter(
    (value) => value === null
  ).length;

  return (
    <>

      {/* Portfolio Loading Status */}

      {accountLoading && (
        <p
          className="dashboard-card-subtitle"
          role="status"
        >

          <span
            className="spinner-border spinner-border-sm me-2"
            aria-hidden="true"
          />

          Loading portfolio information...

        </p>
      )}

      {/* Market Valuation Status */}

      {account &&
        marketLoading &&
        account.holdings.length > 0 && (
          <p className="dashboard-card-subtitle">
            Fetching market prices for portfolio valuation...
          </p>
        )}

      {!marketLoading &&
        account &&
        unavailableCount > 0 && (
          <div className="alert alert-warning small">

            Market prices are unavailable for{" "}
            {unavailableCount} holding(s).

            Complete portfolio valuation and unrealized
            P&L are currently unavailable.

            Available funds and realized P&L are unaffected.

          </div>
        )}

      {/* Portfolio Cards */}

      <div className="row g-3 mb-4">

        {portfolioData.map(
          ({ title, value, description, color }) => (
            <div
              className="col-xl-4 col-md-6"
              key={title}
            >

              <div className="portfolio-card">

                <p className="portfolio-label">
                  {title}
                </p>

                <h3 className={color || ""}>
                  {formatCurrency(value)}
                </h3>

                <p className="portfolio-description">
                  {description}
                </p>

              </div>

            </div>
          )
        )}

      </div>

    </>
  );
}

export default PortfolioOverview;