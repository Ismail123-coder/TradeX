import React from "react";
import { Link } from "react-router-dom";
function StockTable({ stocks, watchlist, onToggleWatchlist }) {
    return (
        <div className="table-responsive">
            <table className="table align-middle market-table">
                <thead>
                    <tr>
                        <th scope="col">Symbol / Company</th>
                        <th scope="col">Price</th>
                        <th scope="col">Change</th>
                        <th scope="col">Volume</th>
                        <th scope="col">Exchange</th>
                        <th scope="col">Watchlist</th>
                    </tr>
                </thead>

                <tbody>
                    {stocks.map((stock) => {
                        const isSaved = watchlist.includes(stock.symbol);

                        return (
                            <tr key={stock.symbol}>
                                <td>
                                    <Link
                                        to={`/market/${stock.symbol}`}
                                        className="fw-semibold text-dark"
                                    >
                                        {stock.symbol}
                                    </Link>
                                    <small className="stock-company">
                                        {stock.company}
                                    </small>
                                </td>

                                <td>
                                    {stock.price.toLocaleString("en-IN", {
                                        style: "currency",
                                        currency: "INR",
                                    })}
                                </td>

                                <td>
                                    <span className={stock.change >= 0 ? "positive" : "negative"}>
                                        {stock.change > 0 ? "+" : ""}
                                        {stock.change.toFixed(2)}%
                                    </span>
                                </td>

                                <td>{stock.volume.toFixed(1)}L</td>
                                <td>{stock.exchange}</td>

                                <td>
                                    <button
                                        type="button"
                                        className="btn btn-sm"
                                        onClick={() => onToggleWatchlist(stock.symbol)}
                                        aria-label={`Watchlist ${stock.symbol}`}
                                        aria-pressed={isSaved}
                                        title={isSaved ? "Remove from watchlist" : "Add to watchlist"}
                                    >
                                        <i
                                            className={
                                                isSaved
                                                    ? "fa-solid fa-star text-warning"
                                                    : "fa-regular fa-star text-secondary"
                                            }
                                            aria-hidden="true"
                                        ></i>
                                    </button>
                                </td>
                            </tr>
                        );
                    })}

                    {stocks.length === 0 && (
                        <tr>
                            <td colSpan={6} className="text-center py-4">
                                No stocks found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

export default StockTable;