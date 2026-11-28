import React from "react";
import { Link, useParams } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import AIPredictionPreview from "../dashboard/AIPredictionPreview";
import stocks from "./stockData";
import StockChart from "./StockChart";

function StockDetails({ watchlist, onToggleWatchlist }) {
    const { symbol } = useParams();

    const stock = stocks.find(
        (item) => item.symbol === symbol.toUpperCase()
    );

    if (!stock) {
        return (
            <DashboardLayout>
                <h2 className="dashboard-heading">Stock not found</h2>

                <Link to="/market" className="auth-link">
                    Back to markets
                </Link>
            </DashboardLayout>
        );
    }

    const isSaved = watchlist.includes(stock.symbol);

    return (
        <DashboardLayout>
            <p className="dashboard-card-subtitle">
                <Link to="/market" className="auth-link">
                    Markets
                </Link>
                {" / Stock details"}
            </p>

            {/* Stock Header */}
            <div className="stock-details-header">
                <div>
                    <h2 className="dashboard-heading">{stock.symbol}</h2>

                    <p className="dashboard-subtitle mb-2">
                        {stock.company} · {stock.exchange}
                    </p>

                    <div className="d-flex align-items-center gap-3 flex-wrap">
                        <h3 className="stock-details-price">
                            {stock.price.toLocaleString("en-IN", {
                                style: "currency",
                                currency: "INR",
                            })}
                        </h3>

                        <span
                            className={
                                stock.change >= 0 ? "positive" : "negative"
                            }
                        >
                            {stock.change > 0 ? "+" : ""}
                            {stock.change.toFixed(2)}%
                        </span>
                    </div>

                    <p className="dashboard-card-subtitle mb-0">
                        Sample data · Not live
                    </p>
                </div>

                {/* Action Buttons */}
                <div className="stock-actions">
                    <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => onToggleWatchlist(stock.symbol)}
                        aria-pressed={isSaved}
                    >
                        <i
                            className={`${isSaved ? "fa-solid text-warning" : "fa-regular"
                                } fa-star me-2`}
                            aria-hidden="true"
                        ></i>

                        {isSaved ? "Saved" : "Watchlist"}
                    </button>

                    <button
                        type="button"
                        className="btn stock-buy-btn"
                        disabled
                    >
                        Buy
                    </button>

                    <button
                        type="button"
                        className="btn stock-sell-btn"
                        disabled
                    >
                        Sell
                    </button>
                </div>
            </div>

            {/* Chart and AI Prediction */}

            <div className="row g-3">
                <div className="col-xl-7">
                    <StockChart key={stock.symbol} stock={stock} />
                </div>

                <div className="col-xl-5">
                    <AIPredictionPreview symbol={stock.symbol} />
                </div>
            </div>
        </DashboardLayout>
    );
}

export default StockDetails;