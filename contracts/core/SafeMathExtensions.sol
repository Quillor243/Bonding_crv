// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/utils/math/SafeMath.sol";

/**
 * @title SafeMathExtensions
 * @dev Расширения для SafeMath с дополнительными проверками безопасности
 */
library SafeMathExtensions {
    using SafeMath for uint256;

    /**
     * @dev Безопасное деление с проверкой на ноль
     */
    function safeDiv(uint256 a, uint256 b, string memory errorMessage) internal pure returns (uint256) {
        require(b > 0, errorMessage);
        return a.div(b);
    }

    /**
     * @dev Безопасное возведение в степень с проверкой переполнения
     */
    function safePow(uint256 base, uint256 exponent) internal pure returns (uint256) {
        if (exponent == 0) {
            return 1;
        }
        
        uint256 result = base;
        for (uint256 i = 1; i < exponent; i++) {
            result = result.mul(base);
        }
        
        return result;
    }

    /**
     * @dev Безопасное вычисление квадратного корня
     */
    function safeSqrt(uint256 x) internal pure returns (uint256) {
        if (x == 0) return 0;
        if (x == 1) return 1;
        
        uint256 z = (x.add(1)).div(2);
        uint256 y = x;
        
        while (z < y) {
            y = z;
            z = (x.div(z).add(z)).div(2);
        }
        
        return y;
    }

    /**
     * @dev Проверка, что число находится в безопасном диапазоне
     */
    function isInSafeRange(uint256 value, uint256 maxValue) internal pure returns (bool) {
        return value <= maxValue;
    }

    /**
     * @dev Безопасное вычисление процента
     */
    function safePercentage(uint256 amount, uint256 percentage, uint256 precision) internal pure returns (uint256) {
        require(percentage <= 100 * precision, "Percentage exceeds 100%");
        return amount.mul(percentage).div(100 * precision);
    }

    /**
     * @dev Безопасное вычисление средней цены
     */
    function safeAverage(uint256 a, uint256 b) internal pure returns (uint256) {
        return a.add(b).div(2);
    }

    /**
     * @dev Безопасное вычисление максимального значения
     */
    function safeMax(uint256 a, uint256 b) internal pure returns (uint256) {
        return a >= b ? a : b;
    }

    /**
     * @dev Безопасное вычисление минимального значения
     */
    function safeMin(uint256 a, uint256 b) internal pure returns (uint256) {
        return a <= b ? a : b;
    }

    /**
     * @dev Безопасное вычисление абсолютной разности
     */
    function safeAbsDiff(uint256 a, uint256 b) internal pure returns (uint256) {
        return a >= b ? a.sub(b) : b.sub(a);
    }

    /**
     * @dev Проверка на переполнение при сложении
     */
    function willOverflowAdd(uint256 a, uint256 b) internal pure returns (bool) {
        return a > type(uint256).max - b;
    }

    /**
     * @dev Проверка на переполнение при умножении
     */
    function willOverflowMul(uint256 a, uint256 b) internal pure returns (bool) {
        if (a == 0) return false;
        return b > type(uint256).max / a;
    }

    /**
     * @dev Безопасное вычисление с округлением вверх
     */
    function ceilDiv(uint256 a, uint256 b) internal pure returns (uint256) {
        require(b > 0, "Division by zero");
        return a.add(b.sub(1)).div(b);
    }

    /**
     * @dev Безопасное вычисление с округлением вниз
     */
    function floorDiv(uint256 a, uint256 b) internal pure returns (uint256) {
        require(b > 0, "Division by zero");
        return a.div(b);
    }
}
