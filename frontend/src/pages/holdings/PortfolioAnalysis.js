import React from "react";

function PortfolioAnalysis({
    holdings,
    totalInvested,
    totalCurrentValue,
}) {
    const hasCompleteValuation =
        Number.isFinite(totalInvested) &&
        Number.isFinite(totalCurrentValue);

    const totalPnl = hasCompleteValuation
        ? totalCurrentValue - totalInvested
        : null;

    const totalReturn =
        hasCompleteValuation && totalInvested > 0
            ? (totalPnl / totalInvested) * 100
            : null;

    const allocation =
        hasCompleteValuation && totalCurrentValue > 0
            ? holdings
                .map((stock) => ({
                    symbol: stock.symbol,
                    exchange: stock.exchange,

                    weight:
                        (stock.currentValue /
                            totalCurrentValue) * 100,
                }))
                .sort((a, b) => b.weight - a.weight)
            : [];

    const returnColor =
        totalReturn === null
            ? "text-muted"
            : totalReturn >= 0
                ? "positive"
                : "negative";

    return (
        <section className="portfolio-card mt-4">

            <h3 className="dashboard-card-heading">
                Portfolio analysis
            </h3>

            <p className="dashboard-card-subtitle">
                Performance and allocation · Simulated investments
            </p>

            <div className="row g-4">

                {/* Investment Performance */}

                <div className="col-lg-4">

                    <p className="portfolio-label">
                        OVERALL RETURN
                    </p>

                    <h3>
                        <span className={returnColor}>
                            {totalReturn === null
                                ? "—"
                                : `${totalReturn > 0 ? "+" : ""}${totalReturn.toFixed(2)}%`}
                        </span>
                    </h3>

                    <p className="portfolio-description">
                        Unrealized return on current holdings
                    </p>

                    <p className="portfolio-label mt-4">
                        TOTAL HOLDINGS
                    </p>

                    <h3>{holdings.length} stocks</h3>

                </div>

                {/* Portfolio Allocation */}

                <div className="col-lg-8">

                    <h3 className="dashboard-card-heading">
                        Portfolio allocation
                    </h3>

                    <p className="dashboard-card-subtitle">
                        Allocation by current stock value,
                        excluding available virtual cash.
                    </p>

                    {allocation.map(
                        ({ symbol, exchange, weight }) => (
                            <div
                                className="mb-3"
                                key={`${exchange}:${symbol}`}
                            >

                                <div className="d-flex justify-content-between mb-2">

                                    <span className="small fw-semibold">
                                        {symbol}
                                    </span>

                                    <span className="small">
                                        {weight.toFixed(2)}%
                                    </span>

                                </div>

                                <div
                                    className="progress"
                                    role="progressbar"
                                    aria-label={`${symbol} portfolio allocation`}
                                    aria-valuenow={weight}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                >

                                    <div
                                        className="progress-bar bg-dark"
                                        style={{ width: `${weight}%` }}
                                    />

                                </div>

                            </div>
                        )
                    )}

                    {holdings.length === 0 ? (

                        <p className="dashboard-card-subtitle">
                            No investments available.
                        </p>

                    ) : !hasCompleteValuation ? (

                        <p className="dashboard-card-subtitle">
                            Portfolio allocation is unavailable
                            because some market prices are missing.
                        </p>

                    ) : allocation.length === 0 ? (

                        <p className="dashboard-card-subtitle">
                            No portfolio value is available
                            for allocation.
                        </p>

                    ) : null}

                </div>

            </div>

        </section>
    );
}

export default PortfolioAnalysis;