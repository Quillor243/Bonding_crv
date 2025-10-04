const { ethers } = require('ethers');

class BondingCurveService {
  constructor(contractAddress, abi, rpcUrl) {
    this.provider = new ethers.providers.JsonRpcProvider(rpcUrl);
    this.contract = new ethers.Contract(contractAddress, abi, this.provider);
  }

  /**
   * Получение текущей цены токена
   */
  async getCurrentPrice() {
    try {
      const price = await this.contract.getCurrentPrice();
      return {
        price: ethers.utils.formatEther(price),
        priceWei: price.toString()
      };
    } catch (error) {
      throw new Error(`Ошибка получения цены: ${error.message}`);
    }
  }

  /**
   * Получение цены покупки для указанного количества токенов
   */
  async getBuyPrice(tokenAmount) {
    try {
      const tokenAmountWei = ethers.utils.parseEther(tokenAmount.toString());
      const price = await this.contract.getBuyPrice(tokenAmountWei);
      return {
        price: ethers.utils.formatEther(price),
        priceWei: price.toString(),
        tokenAmount: tokenAmount,
        tokenAmountWei: tokenAmountWei.toString()
      };
    } catch (error) {
      throw new Error(`Ошибка расчета цены покупки: ${error.message}`);
    }
  }

  /**
   * Получение цены продажи для указанного количества токенов
   */
  async getSellPrice(tokenAmount) {
    try {
      const tokenAmountWei = ethers.utils.parseEther(tokenAmount.toString());
      const price = await this.contract.getSellPrice(tokenAmountWei);
      return {
        price: ethers.utils.formatEther(price),
        priceWei: price.toString(),
        tokenAmount: tokenAmount,
        tokenAmountWei: tokenAmountWei.toString()
      };
    } catch (error) {
      throw new Error(`Ошибка расчета цены продажи: ${error.message}`);
    }
  }

  /**
   * Получение статистики кривой
   */
  async getCurveStats() {
    try {
      const stats = await this.contract.getCurveStats();
      return {
        currentPrice: ethers.utils.formatEther(stats.currentPrice),
        tokensSold: ethers.utils.formatEther(stats.tokensSold),
        totalReserves: ethers.utils.formatEther(stats.totalReserves),
        maxTokens: ethers.utils.formatEther(stats.maxTokens),
        slopeParam: ethers.utils.formatEther(stats.slopeParam),
        initialPriceParam: ethers.utils.formatEther(stats.initialPriceParam),
        reserveRatio: stats.reserveRatio.toString(),
        progress: (parseFloat(ethers.utils.formatEther(stats.tokensSold)) / 
                  parseFloat(ethers.utils.formatEther(stats.maxTokens))) * 100
      };
    } catch (error) {
      throw new Error(`Ошибка получения статистики: ${error.message}`);
    }
  }

  /**
   * Получение баланса токенов пользователя
   */
  async getTokenBalance(userAddress) {
    try {
      const balance = await this.contract.balanceOf(userAddress);
      return {
        balance: ethers.utils.formatEther(balance),
        balanceWei: balance.toString()
      };
    } catch (error) {
      throw new Error(`Ошибка получения баланса: ${error.message}`);
    }
  }

  /**
   * Получение общего количества токенов в обращении
   */
  async getTotalSupply() {
    try {
      const totalSupply = await this.contract.totalSupply();
      return {
        totalSupply: ethers.utils.formatEther(totalSupply),
        totalSupplyWei: totalSupply.toString()
      };
    } catch (error) {
      throw new Error(`Ошибка получения общего количества: ${error.message}`);
    }
  }

  /**
   * Получение истории событий покупки
   */
  async getBuyEvents(fromBlock = 0, toBlock = 'latest') {
    try {
      const filter = this.contract.filters.TokensBought();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);
      
      return events.map(event => ({
        blockNumber: event.blockNumber,
        transactionHash: event.transactionHash,
        buyer: event.args.buyer,
        tokenAmount: ethers.utils.formatEther(event.args.tokenAmount),
        ethAmount: ethers.utils.formatEther(event.args.ethAmount),
        newPrice: ethers.utils.formatEther(event.args.newPrice),
        timestamp: null // Можно добавить получение timestamp из блока
      }));
    } catch (error) {
      throw new Error(`Ошибка получения событий покупки: ${error.message}`);
    }
  }

  /**
   * Получение истории событий продажи
   */
  async getSellEvents(fromBlock = 0, toBlock = 'latest') {
    try {
      const filter = this.contract.filters.TokensSold();
      const events = await this.contract.queryFilter(filter, fromBlock, toBlock);
      
      return events.map(event => ({
        blockNumber: event.blockNumber,
        transactionHash: event.transactionHash,
        seller: event.args.seller,
        tokenAmount: ethers.utils.formatEther(event.args.tokenAmount),
        ethAmount: ethers.utils.formatEther(event.args.ethAmount),
        newPrice: ethers.utils.formatEther(event.args.newPrice),
        timestamp: null
      }));
    } catch (error) {
      throw new Error(`Ошибка получения событий продажи: ${error.message}`);
    }
  }

  /**
   * Получение всех торговых событий
   */
  async getAllTradeEvents(fromBlock = 0, toBlock = 'latest') {
    try {
      const [buyEvents, sellEvents] = await Promise.all([
        this.getBuyEvents(fromBlock, toBlock),
        this.getSellEvents(fromBlock, toBlock)
      ]);

      const allEvents = [
        ...buyEvents.map(event => ({ ...event, type: 'buy' })),
        ...sellEvents.map(event => ({ ...event, type: 'sell' }))
      ];

      // Сортировка по номеру блока
      return allEvents.sort((a, b) => b.blockNumber - a.blockNumber);
    } catch (error) {
      throw new Error(`Ошибка получения торговых событий: ${error.message}`);
    }
  }

  /**
   * Получение статистики торговли
   */
  async getTradingStats(fromBlock = 0, toBlock = 'latest') {
    try {
      const events = await this.getAllTradeEvents(fromBlock, toBlock);
      
      const stats = {
        totalTrades: events.length,
        totalBuyTrades: events.filter(e => e.type === 'buy').length,
        totalSellTrades: events.filter(e => e.type === 'sell').length,
        totalVolumeETH: events.reduce((sum, event) => sum + parseFloat(event.ethAmount), 0),
        totalTokensTraded: events.reduce((sum, event) => sum + parseFloat(event.tokenAmount), 0),
        uniqueTraders: new Set(events.map(e => e.buyer || e.seller)).size,
        averageTradeSize: 0,
        largestTrade: null
      };

      if (stats.totalTrades > 0) {
        stats.averageTradeSize = stats.totalVolumeETH / stats.totalTrades;
        stats.largestTrade = events.reduce((max, event) => 
          parseFloat(event.ethAmount) > parseFloat(max.ethAmount) ? event : max
        );
      }

      return stats;
    } catch (error) {
      throw new Error(`Ошибка получения статистики торговли: ${error.message}`);
    }
  }

  /**
   * Получение информации о последних блоках
   */
  async getRecentBlocks(count = 10) {
    try {
      const currentBlock = await this.provider.getBlockNumber();
      const blocks = [];
      
      for (let i = 0; i < count; i++) {
        const blockNumber = currentBlock - i;
        const block = await this.provider.getBlock(blockNumber);
        blocks.push({
          number: block.number,
          timestamp: block.timestamp,
          transactions: block.transactions.length,
          gasUsed: block.gasUsed.toString(),
          gasLimit: block.gasLimit.toString()
        });
      }
      
      return blocks;
    } catch (error) {
      throw new Error(`Ошибка получения информации о блоках: ${error.message}`);
    }
  }

  /**
   * Мониторинг новых событий
   */
  startEventMonitoring(callback) {
    const buyFilter = this.contract.filters.TokensBought();
    const sellFilter = this.contract.filters.TokensSold();

    this.contract.on(buyFilter, (buyer, tokenAmount, ethAmount, newPrice, event) => {
      callback({
        type: 'buy',
        buyer,
        tokenAmount: ethers.utils.formatEther(tokenAmount),
        ethAmount: ethers.utils.formatEther(ethAmount),
        newPrice: ethers.utils.formatEther(newPrice),
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber
      });
    });

    this.contract.on(sellFilter, (seller, tokenAmount, ethAmount, newPrice, event) => {
      callback({
        type: 'sell',
        seller,
        tokenAmount: ethers.utils.formatEther(tokenAmount),
        ethAmount: ethers.utils.formatEther(ethAmount),
        newPrice: ethers.utils.formatEther(newPrice),
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber
      });
    });
  }

  /**
   * Остановка мониторинга событий
   */
  stopEventMonitoring() {
    this.contract.removeAllListeners();
  }
}

module.exports = BondingCurveService;
