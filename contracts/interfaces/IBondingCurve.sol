// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IBondingCurve
 * @dev Интерфейс для bonding curve токена
 */
interface IBondingCurve {
    /**
     * @dev Покупка токенов за ETH
     * @param tokenAmount Количество токенов для покупки
     */
    function buyTokens(uint256 tokenAmount) external payable;

    /**
     * @dev Продажа токенов за ETH
     * @param tokenAmount Количество токенов для продажи
     */
    function sellTokens(uint256 tokenAmount) external;

    /**
     * @dev Получение текущей цены токена
     * @return Текущая цена в wei
     */
    function getCurrentPrice() external view returns (uint256);

    /**
     * @dev Получение цены покупки для указанного количества токенов
     * @param tokenAmount Количество токенов
     * @return Цена в wei
     */
    function getBuyPrice(uint256 tokenAmount) external view returns (uint256);

    /**
     * @dev Получение цены продажи для указанного количества токенов
     * @param tokenAmount Количество токенов
     * @return Цена в wei
     */
    function getSellPrice(uint256 tokenAmount) external view returns (uint256);

    /**
     * @dev Получение статистики кривой
     * @return currentPrice Текущая цена
     * @return tokensSold Количество проданных токенов
     * @return totalReserves Общие резервы
     * @return maxTokens Максимальное количество токенов
     * @return slopeParam Параметр наклона
     * @return initialPriceParam Начальная цена
     */
    function getCurveStats() external view returns (
        uint256 currentPrice,
        uint256 tokensSold,
        uint256 totalReserves,
        uint256 maxTokens,
        uint256 slopeParam,
        uint256 initialPriceParam
    );
}
