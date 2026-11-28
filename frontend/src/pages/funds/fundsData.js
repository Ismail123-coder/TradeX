const fundsData = {
  initialBalance: 1000000,
  utilizedFunds: 0,
  reservedFunds: 0,
};

export const availableBalance =
  fundsData.initialBalance -
  fundsData.utilizedFunds -
  fundsData.reservedFunds;

export default fundsData;