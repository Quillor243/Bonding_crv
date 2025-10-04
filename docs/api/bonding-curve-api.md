# Bonding Curve API Documentation

## Обзор

API для взаимодействия с линейной bonding curve токеном. Предоставляет функции для покупки/продажи токенов, получения информации о кривой и управления казначейством.

## Контракты

### LinearBondingCurve

Основной контракт bonding curve токена.

#### Функции

##### buyTokens(uint256 tokenAmount)
Покупка токенов за ETH.

**Параметры:**
- `tokenAmount` (uint256): Количество токенов для покупки

**Возвращает:**
- Событие `TokensBought` с деталями покупки

**Пример:**
```solidity
uint256 tokenAmount = 10 * 10**18; // 10 токенов
uint256 price = bondingCurve.getBuyPrice(tokenAmount);
bondingCurve.buyTokens(tokenAmount, { value: price });
```

##### sellTokens(uint256 tokenAmount)
Продажа токенов за ETH.

**Параметры:**
- `tokenAmount` (uint256): Количество токенов для продажи

**Возвращает:**
- Событие `TokensSold` с деталями продажи

**Пример:**
```solidity
uint256 tokenAmount = 5 * 10**18; // 5 токенов
bondingCurve.sellTokens(tokenAmount);
```

##### getCurrentPrice()
Получение текущей цены токена.

**Возвращает:**
- `uint256`: Текущая цена в wei

##### getBuyPrice(uint256 tokenAmount)
Получение цены покупки для указанного количества токенов.

**Параметры:**
- `tokenAmount` (uint256): Количество токенов

**Возвращает:**
- `uint256`: Цена покупки в wei

##### getSellPrice(uint256 tokenAmount)
Получение цены продажи для указанного количества токенов.

**Параметры:**
- `tokenAmount` (uint256): Количество токенов

**Возвращает:**
- `uint256`: Цена продажи в wei

##### getCurveStats()
Получение статистики кривой.

**Возвращает:**
- `currentPrice` (uint256): Текущая цена
- `tokensSold` (uint256): Количество проданных токенов
- `totalReserves` (uint256): Общие резервы
- `maxTokens` (uint256): Максимальное количество токенов
- `slopeParam` (uint256): Параметр наклона
- `initialPriceParam` (uint256): Начальная цена

#### События

##### TokensBought
```solidity
event TokensBought(address indexed buyer, uint256 tokenAmount, uint256 ethAmount, uint256 newPrice);
```

##### TokensSold
```solidity
event TokensSold(address indexed seller, uint256 tokenAmount, uint256 ethAmount, uint256 newPrice);
```

### Treasury

Контракт управления казначейством.

#### Функции

##### withdrawImmediate(address token, uint256 amount, address to, string memory reason)
Немедленный вывод средств (для небольших сумм).

**Параметры:**
- `token` (address): Адрес токена (0x0 для ETH)
- `amount` (uint256): Сумма для вывода
- `to` (address): Адрес получателя
- `reason` (string): Причина вывода

##### createWithdrawalRequest(address token, uint256 amount, address to, string memory reason)
Создание запроса на вывод средств (для больших сумм).

**Параметры:**
- `token` (address): Адрес токена
- `amount` (uint256): Сумма для вывода
- `to` (address): Адрес получателя
- `reason` (string): Причина вывода

**Возвращает:**
- `bytes32`: ID запроса

##### executeWithdrawalRequest(bytes32 requestId)
Выполнение запроса на вывод средств.

**Параметры:**
- `requestId` (bytes32): ID запроса

## Математика

### Линейная Bonding Curve

Формула цены:
```
P(x) = slope * x + initialPrice
```

где:
- `P(x)` - цена токена при количестве x
- `slope` - наклон кривой
- `initialPrice` - начальная цена
- `x` - количество токенов в обращении

### Вычисление цены покупки

Для покупки используется интеграл:
```
∫[x1 to x2] (slope * x + initialPrice) dx
= slope * (x2² - x1²) / 2 + initialPrice * (x2 - x1)
```

### Вычисление цены продажи

Для продажи используется тот же интеграл, но в обратном направлении.

## Безопасность

### Защита от переполнений
- Использование SafeMath для всех арифметических операций
- Проверка границ и валидация входных данных
- Защита от reentrancy атак

### Права доступа
- Только владелец может управлять настройками
- Пауза/возобновление операций
- Контроль казначейства

## Примеры использования

### JavaScript/TypeScript

```typescript
import { ethers } from 'ethers';
import { LinearBondingCurve__factory } from './types';

const provider = new ethers.providers.JsonRpcProvider('http://localhost:8545');
const signer = provider.getSigner();
const bondingCurve = LinearBondingCurve__factory.connect(CONTRACT_ADDRESS, signer);

// Покупка токенов
const tokenAmount = ethers.utils.parseEther("10");
const buyPrice = await bondingCurve.getBuyPrice(tokenAmount);
const tx = await bondingCurve.buyTokens(tokenAmount, { value: buyPrice });
await tx.wait();

// Продажа токенов
const sellAmount = ethers.utils.parseEther("5");
const tx2 = await bondingCurve.sellTokens(sellAmount);
await tx2.wait();

// Получение статистики
const stats = await bondingCurve.getCurveStats();
console.log('Current price:', ethers.utils.formatEther(stats.currentPrice));
```

### Python

```python
from web3 import Web3
import json

w3 = Web3(Web3.HTTPProvider('http://localhost:8545'))

# Загрузка ABI
with open('artifacts/contracts/core/LinearBondingCurve.sol/LinearBondingCurve.json') as f:
    contract_data = json.load(f)

contract = w3.eth.contract(
    address=CONTRACT_ADDRESS,
    abi=contract_data['abi']
)

# Покупка токенов
token_amount = Web3.toWei(10, 'ether')
buy_price = contract.functions.getBuyPrice(token_amount).call()
tx = contract.functions.buyTokens(token_amount).transact({'value': buy_price})
receipt = w3.eth.waitForTransactionReceipt(tx)
```
