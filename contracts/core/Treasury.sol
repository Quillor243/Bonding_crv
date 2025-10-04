// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/math/SafeMath.sol";

/**
 * @title Treasury
 * @dev Система управления казначейством для bonding curve токена
 */
contract Treasury is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using SafeMath for uint256;

    // Структуры
    struct WithdrawalRequest {
        address token;
        uint256 amount;
        address to;
        uint256 timestamp;
        bool executed;
        string reason;
    }

    struct TreasuryStats {
        uint256 totalEthReserve;
        uint256 totalTokenReserve;
        uint256 totalWithdrawals;
        uint256 lastWithdrawalTime;
    }

    // Состояние
    mapping(address => uint256) public tokenReserves;
    mapping(address => uint256) public dailyWithdrawals;
    mapping(bytes32 => WithdrawalRequest) public withdrawalRequests;
    
    uint256 public dailyWithdrawalLimit = 10 ether; // Лимит дневных выводов
    uint256 public withdrawalDelay = 24 hours; // Задержка для больших выводов
    uint256 public largeWithdrawalThreshold = 1 ether; // Порог для больших выводов
    
    address[] public authorizedTokens;
    mapping(address => bool) public isAuthorizedToken;
    
    // События
    event FundsReceived(address indexed token, uint256 amount, address indexed from);
    event FundsWithdrawn(address indexed token, uint256 amount, address indexed to, string reason);
    event WithdrawalRequestCreated(bytes32 indexed requestId, address indexed token, uint256 amount, address indexed to);
    event WithdrawalRequestExecuted(bytes32 indexed requestId);
    event DailyLimitUpdated(uint256 oldLimit, uint256 newLimit);
    event WithdrawalDelayUpdated(uint256 oldDelay, uint256 newDelay);
    event LargeWithdrawalThresholdUpdated(uint256 oldThreshold, uint256 newThreshold);
    event TokenAuthorized(address indexed token);
    event TokenDeauthorized(address indexed token);

    constructor() {
        // ETH всегда авторизован
        isAuthorizedToken[address(0)] = true;
        authorizedTokens.push(address(0));
    }

    /**
     * @dev Получение ETH
     */
    receive() external payable {
        tokenReserves[address(0)] = tokenReserves[address(0)].add(msg.value);
        emit FundsReceived(address(0), msg.value, msg.sender);
    }

    /**
     * @dev Получение ERC20 токенов
     */
    function receiveToken(address token, uint256 amount) external {
        require(isAuthorizedToken[token], "Token not authorized");
        
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        tokenReserves[token] = tokenReserves[token].add(amount);
        
        emit FundsReceived(token, amount, msg.sender);
    }

    /**
     * @dev Немедленный вывод средств (только владелец, для небольших сумм)
     */
    function withdrawImmediate(
        address token,
        uint256 amount,
        address to,
        string memory reason
    ) external onlyOwner nonReentrant whenNotPaused {
        require(amount > 0, "Amount must be positive");
        require(to != address(0), "Invalid recipient");
        require(tokenReserves[token] >= amount, "Insufficient reserve");
        require(isAuthorizedToken[token], "Token not authorized");
        
        // Проверяем дневной лимит
        require(
            dailyWithdrawals[token].add(amount) <= dailyWithdrawalLimit,
            "Daily withdrawal limit exceeded"
        );
        
        // Для больших сумм требуем задержку
        if (amount >= largeWithdrawalThreshold) {
            revert("Large withdrawal requires request");
        }
        
        _executeWithdrawal(token, amount, to, reason);
    }

    /**
     * @dev Создание запроса на вывод средств
     */
    function createWithdrawalRequest(
        address token,
        uint256 amount,
        address to,
        string memory reason
    ) external onlyOwner returns (bytes32) {
        require(amount > 0, "Amount must be positive");
        require(to != address(0), "Invalid recipient");
        require(tokenReserves[token] >= amount, "Insufficient reserve");
        require(isAuthorizedToken[token], "Token not authorized");
        require(amount >= largeWithdrawalThreshold, "Amount below threshold");
        
        bytes32 requestId = keccak256(
            abi.encodePacked(token, amount, to, block.timestamp, reason)
        );
        
        withdrawalRequests[requestId] = WithdrawalRequest({
            token: token,
            amount: amount,
            to: to,
            timestamp: block.timestamp,
            executed: false,
            reason: reason
        });
        
        emit WithdrawalRequestCreated(requestId, token, amount, to);
        return requestId;
    }

    /**
     * @dev Выполнение запроса на вывод средств (после задержки)
     */
    function executeWithdrawalRequest(bytes32 requestId) external onlyOwner nonReentrant whenNotPaused {
        WithdrawalRequest storage request = withdrawalRequests[requestId];
        require(request.amount > 0, "Request not found");
        require(!request.executed, "Request already executed");
        require(
            block.timestamp >= request.timestamp.add(withdrawalDelay),
            "Withdrawal delay not met"
        );
        
        // Проверяем дневной лимит
        require(
            dailyWithdrawals[request.token].add(request.amount) <= dailyWithdrawalLimit,
            "Daily withdrawal limit exceeded"
        );
        
        request.executed = true;
        _executeWithdrawal(request.token, request.amount, request.to, request.reason);
        
        emit WithdrawalRequestExecuted(requestId);
    }

    /**
     * @dev Внутренняя функция выполнения вывода
     */
    function _executeWithdrawal(
        address token,
        uint256 amount,
        address to,
        string memory reason
    ) internal {
        tokenReserves[token] = tokenReserves[token].sub(amount);
        dailyWithdrawals[token] = dailyWithdrawals[token].add(amount);
        
        if (token == address(0)) {
            payable(to).transfer(amount);
        } else {
            IERC20(token).safeTransfer(to, amount);
        }
        
        emit FundsWithdrawn(token, amount, to, reason);
    }

    /**
     * @dev Авторизация токена
     */
    function authorizeToken(address token) external onlyOwner {
        require(token != address(0), "Cannot authorize zero address");
        require(!isAuthorizedToken[token], "Token already authorized");
        
        isAuthorizedToken[token] = true;
        authorizedTokens.push(token);
        
        emit TokenAuthorized(token);
    }

    /**
     * @dev Деавторизация токена
     */
    function deauthorizeToken(address token) external onlyOwner {
        require(isAuthorizedToken[token], "Token not authorized");
        require(tokenReserves[token] == 0, "Token has reserves");
        
        isAuthorizedToken[token] = false;
        
        // Удаляем из массива
        for (uint256 i = 0; i < authorizedTokens.length; i++) {
            if (authorizedTokens[i] == token) {
                authorizedTokens[i] = authorizedTokens[authorizedTokens.length - 1];
                authorizedTokens.pop();
                break;
            }
        }
        
        emit TokenDeauthorized(token);
    }

    /**
     * @dev Обновление дневного лимита
     */
    function setDailyWithdrawalLimit(uint256 newLimit) external onlyOwner {
        require(newLimit > 0, "Limit must be positive");
        uint256 oldLimit = dailyWithdrawalLimit;
        dailyWithdrawalLimit = newLimit;
        emit DailyLimitUpdated(oldLimit, newLimit);
    }

    /**
     * @dev Обновление задержки вывода
     */
    function setWithdrawalDelay(uint256 newDelay) external onlyOwner {
        require(newDelay > 0, "Delay must be positive");
        uint256 oldDelay = withdrawalDelay;
        withdrawalDelay = newDelay;
        emit WithdrawalDelayUpdated(oldDelay, newDelay);
    }

    /**
     * @dev Обновление порога больших выводов
     */
    function setLargeWithdrawalThreshold(uint256 newThreshold) external onlyOwner {
        require(newThreshold > 0, "Threshold must be positive");
        uint256 oldThreshold = largeWithdrawalThreshold;
        largeWithdrawalThreshold = newThreshold;
        emit LargeWithdrawalThresholdUpdated(oldThreshold, newThreshold);
    }

    /**
     * @dev Сброс дневных счетчиков
     */
    function resetDailyCounters() external onlyOwner {
        for (uint256 i = 0; i < authorizedTokens.length; i++) {
            dailyWithdrawals[authorizedTokens[i]] = 0;
        }
    }

    /**
     * @dev Получение статистики казначейства
     */
    function getTreasuryStats() external view returns (TreasuryStats memory) {
        uint256 totalEth = tokenReserves[address(0)];
        uint256 totalTokens = 0;
        uint256 totalWithdrawals = 0;
        uint256 lastWithdrawal = 0;
        
        for (uint256 i = 1; i < authorizedTokens.length; i++) {
            totalTokens = totalTokens.add(tokenReserves[authorizedTokens[i]]);
            totalWithdrawals = totalWithdrawals.add(dailyWithdrawals[authorizedTokens[i]]);
        }
        
        return TreasuryStats({
            totalEthReserve: totalEth,
            totalTokenReserve: totalTokens,
            totalWithdrawals: totalWithdrawals.add(dailyWithdrawals[address(0)]),
            lastWithdrawalTime: lastWithdrawal
        });
    }

    /**
     * @dev Получение резерва токена
     */
    function getTokenReserve(address token) external view returns (uint256) {
        return tokenReserves[token];
    }

    /**
     * @dev Получение дневного вывода токена
     */
    function getDailyWithdrawal(address token) external view returns (uint256) {
        return dailyWithdrawals[token];
    }

    /**
     * @dev Получение списка авторизованных токенов
     */
    function getAuthorizedTokens() external view returns (address[] memory) {
        return authorizedTokens;
    }

    /**
     * @dev Пауза контракта
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev Возобновление работы контракта
     */
    function unpause() external onlyOwner {
        _unpause();
    }
}
