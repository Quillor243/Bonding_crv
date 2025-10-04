// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/SafeMath.sol";
import "../interfaces/IBondingCurve.sol";
import "../libraries/LinearMath.sol";

/**
 * @title LinearBondingCurve
 * @dev Реализация линейной bonding curve для токена
 * Формула цены: P(x) = slope * x + initialPrice
 */
contract LinearBondingCurve is IBondingCurve, ERC20, Ownable, Pausable, ReentrancyGuard {
    using SafeMath for uint256;
    using SafeERC20 for IERC20;

    // Параметры кривой
    uint256 public immutable slope;           // Наклон кривой (цена за токен)
    uint256 public immutable initialPrice;    // Начальная цена
    uint256 public immutable maxSupply;       // Максимальное количество токенов
    uint256 public immutable reserveRatio;    // Коэффициент резерва (например, 1000 = 1.000)

    // Состояние системы
    uint256 public totalReserve;              // Общий резерв ETH
    uint256 public totalTokensSold;           // Общее количество проданных токенов
    address public treasury;                  // Адрес казначейства

    // События
    event TokensBought(address indexed buyer, uint256 tokenAmount, uint256 ethAmount, uint256 newPrice);
    event TokensSold(address indexed seller, uint256 tokenAmount, uint256 ethAmount, uint256 newPrice);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event ReserveWithdrawn(uint256 amount, address indexed to);

    constructor(
        string memory name,
        string memory symbol,
        uint256 _slope,
        uint256 _initialPrice,
        uint256 _maxSupply,
        uint256 _reserveRatio,
        address _treasury
    ) ERC20(name, symbol) {
        require(_slope > 0, "Slope must be positive");
        require(_initialPrice > 0, "Initial price must be positive");
        require(_maxSupply > 0, "Max supply must be positive");
        require(_reserveRatio > 0, "Reserve ratio must be positive");
        require(_treasury != address(0), "Treasury cannot be zero address");

        slope = _slope;
        initialPrice = _initialPrice;
        maxSupply = _maxSupply;
        reserveRatio = _reserveRatio;
        treasury = _treasury;
    }

    /**
     * @dev Покупка токенов за ETH
     * @param tokenAmount Количество токенов для покупки
     */
    function buyTokens(uint256 tokenAmount) external payable nonReentrant whenNotPaused {
        require(tokenAmount > 0, "Token amount must be positive");
        require(totalTokensSold.add(tokenAmount) <= maxSupply, "Exceeds max supply");
        
        uint256 ethRequired = LinearMath.calculateBuyPrice(tokenAmount, slope, initialPrice, totalTokensSold);
        require(msg.value >= ethRequired, "Insufficient ETH sent");
        
        // Обновляем состояние
        totalTokensSold = totalTokensSold.add(tokenAmount);
        totalReserve = totalReserve.add(ethRequired);
        
        // Минтим токены покупателю
        _mint(msg.sender, tokenAmount);
        
        // Возвращаем излишки ETH
        if (msg.value > ethRequired) {
            payable(msg.sender).transfer(msg.value.sub(ethRequired));
        }
        
        // Вычисляем новую цену
        uint256 newPrice = LinearMath.calculateCurrentPrice(slope, initialPrice, totalTokensSold);
        
        emit TokensBought(msg.sender, tokenAmount, ethRequired, newPrice);
    }

    /**
     * @dev Продажа токенов за ETH
     * @param tokenAmount Количество токенов для продажи
     */
    function sellTokens(uint256 tokenAmount) external nonReentrant whenNotPaused {
        require(tokenAmount > 0, "Token amount must be positive");
        require(balanceOf(msg.sender) >= tokenAmount, "Insufficient token balance");
        require(totalTokensSold >= tokenAmount, "Cannot sell more than total sold");
        
        uint256 ethReceived = LinearMath.calculateSellPrice(tokenAmount, slope, initialPrice, totalTokensSold);
        require(address(this).balance >= ethReceived, "Insufficient contract balance");
        
        // Обновляем состояние
        totalTokensSold = totalTokensSold.sub(tokenAmount);
        totalReserve = totalReserve.sub(ethReceived);
        
        // Сжигаем токены
        _burn(msg.sender, tokenAmount);
        
        // Отправляем ETH продавцу
        payable(msg.sender).transfer(ethReceived);
        
        // Вычисляем новую цену
        uint256 newPrice = LinearMath.calculateCurrentPrice(slope, initialPrice, totalTokensSold);
        
        emit TokensSold(msg.sender, tokenAmount, ethReceived, newPrice);
    }

    /**
     * @dev Получение текущей цены токена
     */
    function getCurrentPrice() external view returns (uint256) {
        return LinearMath.calculateCurrentPrice(slope, initialPrice, totalTokensSold);
    }

    /**
     * @dev Получение цены покупки для указанного количества токенов
     */
    function getBuyPrice(uint256 tokenAmount) external view returns (uint256) {
        return LinearMath.calculateBuyPrice(tokenAmount, slope, initialPrice, totalTokensSold);
    }

    /**
     * @dev Получение цены продажи для указанного количества токенов
     */
    function getSellPrice(uint256 tokenAmount) external view returns (uint256) {
        return LinearMath.calculateSellPrice(tokenAmount, slope, initialPrice, totalTokensSold);
    }

    /**
     * @dev Обновление адреса казначейства (только владелец)
     */
    function setTreasury(address newTreasury) external onlyOwner {
        require(newTreasury != address(0), "Treasury cannot be zero address");
        address oldTreasury = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(oldTreasury, newTreasury);
    }

    /**
     * @dev Вывод средств в казначейство (только владелец)
     */
    function withdrawToTreasury(uint256 amount) external onlyOwner {
        require(amount <= address(this).balance, "Insufficient balance");
        require(treasury != address(0), "Treasury not set");
        
        payable(treasury).transfer(amount);
        emit ReserveWithdrawn(amount, treasury);
    }

    /**
     * @dev Получение статистики кривой
     */
    function getCurveStats() external view returns (
        uint256 currentPrice,
        uint256 tokensSold,
        uint256 totalReserves,
        uint256 maxTokens,
        uint256 slopeParam,
        uint256 initialPriceParam
    ) {
        return (
            LinearMath.calculateCurrentPrice(slope, initialPrice, totalTokensSold),
            totalTokensSold,
            totalReserve,
            maxSupply,
            slope,
            initialPrice
        );
    }

    /**
     * @dev Пауза контракта (только владелец)
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev Возобновление работы контракта (только владелец)
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @dev Получение баланса контракта
     */
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    // Функция для получения ETH (fallback)
    receive() external payable {
        // Автоматически покупаем токены на полученный ETH
        if (msg.value > 0) {
            buyTokens(1); // Минимальная покупка
        }
    }
}
