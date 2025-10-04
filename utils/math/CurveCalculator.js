/**
 * Утилиты для расчета линейной bonding curve
 */

class CurveCalculator {
  /**
   * Вычисление текущей цены токена
   * @param {number} slope - Наклон кривой
   * @param {number} initialPrice - Начальная цена
   * @param {number} tokensSold - Количество проданных токенов
   * @returns {number} Текущая цена
   */
  static calculateCurrentPrice(slope, initialPrice, tokensSold) {
    if (tokensSold < 0) {
      throw new Error('Количество проданных токенов не может быть отрицательным');
    }
    
    return slope * tokensSold + initialPrice;
  }

  /**
   * Вычисление цены покупки для указанного количества токенов
   * Использует интеграл: ∫[x1 to x2] (slope * x + initialPrice) dx
   * @param {number} tokenAmount - Количество токенов для покупки
   * @param {number} slope - Наклон кривой
   * @param {number} initialPrice - Начальная цена
   * @param {number} currentTokensSold - Текущее количество проданных токенов
   * @returns {number} Цена покупки
   */
  static calculateBuyPrice(tokenAmount, slope, initialPrice, currentTokensSold) {
    if (tokenAmount <= 0) {
      throw new Error('Количество токенов должно быть положительным');
    }

    const x1 = currentTokensSold;
    const x2 = currentTokensSold + tokenAmount;
    
    // ∫[x1 to x2] (slope * x + initialPrice) dx
    // = slope * (x2² - x1²) / 2 + initialPrice * (x2 - x1)
    const slopePart = slope * (x2 * x2 - x1 * x1) / 2;
    const initialPricePart = initialPrice * tokenAmount;
    
    return slopePart + initialPricePart;
  }

  /**
   * Вычисление цены продажи для указанного количества токенов
   * @param {number} tokenAmount - Количество токенов для продажи
   * @param {number} slope - Наклон кривой
   * @param {number} initialPrice - Начальная цена
   * @param {number} currentTokensSold - Текущее количество проданных токенов
   * @returns {number} Цена продажи
   */
  static calculateSellPrice(tokenAmount, slope, initialPrice, currentTokensSold) {
    if (tokenAmount <= 0) {
      throw new Error('Количество токенов должно быть положительным');
    }

    if (currentTokensSold < tokenAmount) {
      throw new Error('Нельзя продать больше токенов, чем было продано');
    }

    const x1 = currentTokensSold - tokenAmount;
    const x2 = currentTokensSold;
    
    // ∫[x1 to x2] (slope * x + initialPrice) dx
    const slopePart = slope * (x2 * x2 - x1 * x1) / 2;
    const initialPricePart = initialPrice * tokenAmount;
    
    return slopePart + initialPricePart;
  }

  /**
   * Вычисление количества токенов, которое можно купить за указанную сумму ETH
   * Решает квадратное уравнение: ETH = slope * tokenAmount² / 2 + initialPrice * tokenAmount
   * @param {number} ethAmount - Количество ETH для покупки
   * @param {number} slope - Наклон кривой
   * @param {number} initialPrice - Начальная цена
   * @param {number} currentTokensSold - Текущее количество проданных токенов
   * @returns {number} Количество токенов
   */
  static calculateTokensForEth(ethAmount, slope, initialPrice, currentTokensSold) {
    if (ethAmount <= 0) {
      throw new Error('Количество ETH должно быть положительным');
    }

    // Квадратное уравнение: a * x² + b * x - c = 0
    // где a = slope / 2, b = initialPrice, c = ethAmount
    const a = slope / 2;
    const b = initialPrice;
    const c = ethAmount;
    
    // Дискриминант: b² + 4ac
    const discriminant = b * b + 4 * a * c;
    
    if (discriminant < 0) {
      throw new Error('Невозможно вычислить количество токенов для данной суммы');
    }
    
    // x = (sqrt(b² + 4ac) - b) / (2a)
    const sqrtDiscriminant = Math.sqrt(discriminant);
    const numerator = sqrtDiscriminant - b;
    const denominator = 2 * a;
    
    return numerator / denominator;
  }

  /**
   * Вычисление ETH, которое можно получить за указанное количество токенов
   * @param {number} tokenAmount - Количество токенов
   * @param {number} slope - Наклон кривой
   * @param {number} initialPrice - Начальная цена
   * @param {number} currentTokensSold - Текущее количество проданных токенов
   * @returns {number} Количество ETH
   */
  static calculateEthForTokens(tokenAmount, slope, initialPrice, currentTokensSold) {
    return this.calculateSellPrice(tokenAmount, slope, initialPrice, currentTokensSold);
  }

  /**
   * Проверка, не приведет ли операция к переполнению
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {boolean} true, если операция безопасна
   */
  static isSafeAdd(a, b) {
    return a <= Number.MAX_SAFE_INTEGER - b;
  }

  /**
   * Проверка, не приведет ли операция к отрицательному результату
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {boolean} true, если операция безопасна
   */
  static isSafeSub(a, b) {
    return a >= b;
  }

  /**
   * Проверка, не приведет ли операция к переполнению
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {boolean} true, если операция безопасна
   */
  static isSafeMul(a, b) {
    if (a === 0) return true;
    return b <= Number.MAX_SAFE_INTEGER / a;
  }

  /**
   * Безопасное сложение с проверкой переполнения
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {number} Результат сложения
   */
  static safeAdd(a, b) {
    if (!this.isSafeAdd(a, b)) {
      throw new Error('Переполнение при сложении');
    }
    return a + b;
  }

  /**
   * Безопасное вычитание с проверкой отрицательного результата
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {number} Результат вычитания
   */
  static safeSub(a, b) {
    if (!this.isSafeSub(a, b)) {
      throw new Error('Отрицательный результат при вычитании');
    }
    return a - b;
  }

  /**
   * Безопасное умножение с проверкой переполнения
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {number} Результат умножения
   */
  static safeMul(a, b) {
    if (!this.isSafeMul(a, b)) {
      throw new Error('Переполнение при умножении');
    }
    return a * b;
  }

  /**
   * Безопасное деление с проверкой на ноль
   * @param {number} a - Делимое
   * @param {number} b - Делитель
   * @returns {number} Результат деления
   */
  static safeDiv(a, b) {
    if (b === 0) {
      throw new Error('Деление на ноль');
    }
    return a / b;
  }

  /**
   * Вычисление квадратного корня (метод Ньютона)
   * @param {number} x - Число для извлечения корня
   * @returns {number} Квадратный корень
   */
  static sqrt(x) {
    if (x < 0) {
      throw new Error('Нельзя извлечь квадратный корень из отрицательного числа');
    }
    
    if (x === 0) return 0;
    if (x === 1) return 1;
    
    let z = (x + 1) / 2;
    let y = x;
    
    while (z < y) {
      y = z;
      z = (x / z + z) / 2;
    }
    
    return y;
  }

  /**
   * Вычисление процента от числа
   * @param {number} amount - Базовое число
   * @param {number} percentage - Процент (0-100)
   * @returns {number} Процент от числа
   */
  static calculatePercentage(amount, percentage) {
    if (percentage < 0 || percentage > 100) {
      throw new Error('Процент должен быть от 0 до 100');
    }
    return amount * percentage / 100;
  }

  /**
   * Вычисление средней цены между двумя точками
   * @param {number} price1 - Первая цена
   * @param {number} price2 - Вторая цена
   * @returns {number} Средняя цена
   */
  static calculateAveragePrice(price1, price2) {
    return (price1 + price2) / 2;
  }

  /**
   * Вычисление максимального значения
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {number} Максимальное значение
   */
  static max(a, b) {
    return a >= b ? a : b;
  }

  /**
   * Вычисление минимального значения
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {number} Минимальное значение
   */
  static min(a, b) {
    return a <= b ? a : b;
  }

  /**
   * Вычисление абсолютной разности
   * @param {number} a - Первое число
   * @param {number} b - Второе число
   * @returns {number} Абсолютная разность
   */
  static absDiff(a, b) {
    return a >= b ? a - b : b - a;
  }

  /**
   * Форматирование числа с указанной точностью
   * @param {number} value - Число для форматирования
   * @param {number} decimals - Количество знаков после запятой
   * @returns {string} Отформатированное число
   */
  static formatNumber(value, decimals = 6) {
    return parseFloat(value.toFixed(decimals));
  }

  /**
   * Проверка валидности параметров кривой
   * @param {number} slope - Наклон кривой
   * @param {number} initialPrice - Начальная цена
   * @param {number} maxSupply - Максимальное количество токенов
   * @returns {object} Результат валидации
   */
  static validateCurveParameters(slope, initialPrice, maxSupply) {
    const errors = [];
    
    if (slope <= 0) {
      errors.push('Наклон кривой должен быть положительным');
    }
    
    if (initialPrice <= 0) {
      errors.push('Начальная цена должна быть положительной');
    }
    
    if (maxSupply <= 0) {
      errors.push('Максимальное количество токенов должно быть положительным');
    }
    
    // Проверка на переполнение
    const maxPrice = this.calculateCurrentPrice(slope, initialPrice, maxSupply);
    if (maxPrice > Number.MAX_SAFE_INTEGER) {
      errors.push('Максимальная цена превышает безопасный диапазон');
    }
    
    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }
}

module.exports = CurveCalculator;
