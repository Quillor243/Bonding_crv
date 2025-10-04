// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/utils/math/SafeMath.sol";

/**
 * @title LinearMath
 * @dev Библиотека для математических вычислений линейной bonding curve
 * Формула цены: P(x) = slope * x + initialPrice
 */
library LinearMath {
    using SafeMath for uint256;

    /**
     * @dev Вычисляет текущую цену токена
     * @param slope Наклон кривой
     * @param initialPrice Начальная цена
     * @param tokensSold Количество проданных токенов
     * @return Текущая цена в wei
     */
    function calculateCurrentPrice(
        uint256 slope,
        uint256 initialPrice,
        uint256 tokensSold
    ) internal pure returns (uint256) {
        return slope.mul(tokensSold).add(initialPrice);
    }

    /**
     * @dev Вычисляет цену покупки для указанного количества токенов
     * Использует интеграл от текущего количества до нового количества
     * ∫[x1 to x2] (slope * x + initialPrice) dx
     * @param tokenAmount Количество токенов для покупки
     * @param slope Наклон кривой
     * @param initialPrice Начальная цена
     * @param currentTokensSold Текущее количество проданных токенов
     * @return Цена покупки в wei
     */
    function calculateBuyPrice(
        uint256 tokenAmount,
        uint256 slope,
        uint256 initialPrice,
        uint256 currentTokensSold
    ) internal pure returns (uint256) {
        require(tokenAmount > 0, "Token amount must be positive");
        
        uint256 x1 = currentTokensSold;
        uint256 x2 = currentTokensSold.add(tokenAmount);
        
        // ∫[x1 to x2] (slope * x + initialPrice) dx
        // = slope * (x2² - x1²) / 2 + initialPrice * (x2 - x1)
        uint256 x1Squared = x1.mul(x1);
        uint256 x2Squared = x2.mul(x2);
        
        uint256 slopePart = slope.mul(x2Squared.sub(x1Squared)).div(2);
        uint256 initialPricePart = initialPrice.mul(tokenAmount);
        
        return slopePart.add(initialPricePart);
    }

    /**
     * @dev Вычисляет цену продажи для указанного количества токенов
     * Использует интеграл от нового количества до текущего количества
     * ∫[x2 to x1] (slope * x + initialPrice) dx
     * @param tokenAmount Количество токенов для продажи
     * @param slope Наклон кривой
     * @param initialPrice Начальная цена
     * @param currentTokensSold Текущее количество проданных токенов
     * @return Цена продажи в wei
     */
    function calculateSellPrice(
        uint256 tokenAmount,
        uint256 slope,
        uint256 initialPrice,
        uint256 currentTokensSold
    ) internal pure returns (uint256) {
        require(tokenAmount > 0, "Token amount must be positive");
        require(currentTokensSold >= tokenAmount, "Cannot sell more than total sold");
        
        uint256 x1 = currentTokensSold.sub(tokenAmount);
        uint256 x2 = currentTokensSold;
        
        // ∫[x1 to x2] (slope * x + initialPrice) dx
        // = slope * (x2² - x1²) / 2 + initialPrice * (x2 - x1)
        uint256 x1Squared = x1.mul(x1);
        uint256 x2Squared = x2.mul(x2);
        
        uint256 slopePart = slope.mul(x2Squared.sub(x1Squared)).div(2);
        uint256 initialPricePart = initialPrice.mul(tokenAmount);
        
        return slopePart.add(initialPricePart);
    }

    /**
     * @dev Вычисляет количество токенов, которое можно купить за указанную сумму ETH
     * Решает квадратное уравнение: ETH = slope * tokenAmount² / 2 + initialPrice * tokenAmount
     * @param ethAmount Количество ETH для покупки
     * @param slope Наклон кривой
     * @param initialPrice Начальная цена
     * @param currentTokensSold Текущее количество проданных токенов
     * @return Количество токенов, которое можно купить
     */
    function calculateTokensForEth(
        uint256 ethAmount,
        uint256 slope,
        uint256 initialPrice,
        uint256 currentTokensSold
    ) internal pure returns (uint256) {
        require(ethAmount > 0, "ETH amount must be positive");
        
        // Квадратное уравнение: a * x² + b * x - c = 0
        // где a = slope / 2, b = initialPrice, c = ethAmount
        uint256 a = slope.div(2);
        uint256 b = initialPrice;
        uint256 c = ethAmount;
        
        // Используем упрощенную формулу для небольших значений
        // x ≈ (sqrt(b² + 4*a*c) - b) / (2*a)
        uint256 discriminant = b.mul(b).add(a.mul(c).mul(4));
        uint256 sqrtDiscriminant = sqrt(discriminant);
        
        require(sqrtDiscriminant >= b, "Invalid calculation");
        uint256 numerator = sqrtDiscriminant.sub(b);
        uint256 denominator = a.mul(2);
        
        return numerator.div(denominator);
    }

    /**
     * @dev Вычисляет квадратный корень (метод Ньютона)
     * @param x Число для извлечения корня
     * @return Квадратный корень
     */
    function sqrt(uint256 x) internal pure returns (uint256) {
        if (x == 0) return 0;
        
        uint256 z = (x.add(1)).div(2);
        uint256 y = x;
        
        while (z < y) {
            y = z;
            z = (x.div(z).add(z)).div(2);
        }
        
        return y;
    }

    /**
     * @dev Проверяет, не приведет ли операция к переполнению
     * @param a Первое число
     * @param b Второе число
     * @return true, если операция безопасна
     */
    function isSafeAdd(uint256 a, uint256 b) internal pure returns (bool) {
        return a <= type(uint256).max - b;
    }

    /**
     * @dev Проверяет, не приведет ли операция к отрицательному результату
     * @param a Первое число
     * @param b Второе число
     * @return true, если операция безопасна
     */
    function isSafeSub(uint256 a, uint256 b) internal pure returns (bool) {
        return a >= b;
    }

    /**
     * @dev Проверяет, не приведет ли операция к переполнению
     * @param a Первое число
     * @param b Второе число
     * @return true, если операция безопасна
     */
    function isSafeMul(uint256 a, uint256 b) internal pure returns (bool) {
        if (a == 0) return true;
        return b <= type(uint256).max / a;
    }
}
