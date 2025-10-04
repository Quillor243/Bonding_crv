# Руководство по деплою Bonding Curve Token

## Подготовка к деплою

### 1. Установка зависимостей

```bash
# Клонирование репозитория
git clone https://github.com/your-username/linear-bonding-curve-token.git
cd linear-bonding-curve-token

# Установка зависимостей
npm install
```

### 2. Настройка окружения

Создайте файл `.env` в корне проекта:

```env
# Приватный ключ для деплоя (НЕ коммитьте!)
PRIVATE_KEY=your_private_key_here

# RPC URLs для различных сетей
SEPOLIA_URL=https://sepolia.infura.io/v3/YOUR_PROJECT_ID
MAINNET_URL=https://mainnet.infura.io/v3/YOUR_PROJECT_ID

# API ключи для верификации
ETHERSCAN_API_KEY=your_etherscan_api_key

# Настройки для отчетов по газу
REPORT_GAS=true
```

### 3. Параметры токена

Отредактируйте файл `scripts/deploy/deploy.js` для настройки параметров:

```javascript
const TOKEN_NAME = "Your Token Name";
const TOKEN_SYMBOL = "YOUR";
const SLOPE = ethers.utils.parseEther("0.001"); // Наклон кривой
const INITIAL_PRICE = ethers.utils.parseEther("0.1"); // Начальная цена
const MAX_SUPPLY = ethers.utils.parseEther("1000"); // Максимальное количество
const RESERVE_RATIO = 1000; // Коэффициент резерва
```

## Локальный деплой

### 1. Запуск локальной сети

```bash
# В одном терминале
npx hardhat node
```

### 2. Деплой контрактов

```bash
# В другом терминале
npx hardhat run scripts/deploy/deploy.js --network localhost
```

### 3. Проверка деплоя

```bash
# Запуск тестов
npx hardhat test

# Проверка покрытия тестами
npx hardhat coverage
```

## Деплой в тестовую сеть (Sepolia)

### 1. Получение тестовых ETH

- Перейдите на [Sepolia Faucet](https://sepoliafaucet.com/)
- Получите тестовые ETH для вашего адреса

### 2. Деплой в Sepolia

```bash
npx hardhat run scripts/deploy/deploy.js --network sepolia
```

### 3. Верификация контрактов

```bash
# Верификация LinearBondingCurve
npx hardhat verify --network sepolia CONTRACT_ADDRESS "Token Name" "SYMBOL" "1000000000000000" "100000000000000000" "1000000000000000000000" "1000" "TREASURY_ADDRESS"

# Верификация Treasury
npx hardhat verify --network sepolia TREASURY_ADDRESS
```

## Деплой в основную сеть

### 1. Подготовка

⚠️ **ВНИМАНИЕ**: Деплой в основную сеть требует реальных ETH и является необратимым!

```bash
# Проверьте все параметры
npx hardhat compile
npx hardhat test

# Проверьте газ
npx hardhat run scripts/deploy/deploy.js --network mainnet --dry-run
```

### 2. Деплой

```bash
npx hardhat run scripts/deploy/deploy.js --network mainnet
```

### 3. Верификация

```bash
npx hardhat verify --network mainnet CONTRACT_ADDRESS [constructor_args]
```

## Пост-деплой настройка

### 1. Настройка казначейства

```javascript
// Подключение к контракту
const treasury = await ethers.getContractAt("Treasury", TREASURY_ADDRESS);

// Настройка лимитов
await treasury.setDailyWithdrawalLimit(ethers.utils.parseEther("50"));
await treasury.setWithdrawalDelay(24 * 60 * 60);
```

### 2. Настройка мониторинга

```javascript
// Настройка событий
bondingCurve.on("TokensBought", (buyer, tokenAmount, ethAmount, newPrice) => {
  console.log(`Покупка: ${buyer} купил ${tokenAmount} токенов за ${ethAmount} ETH`);
});

bondingCurve.on("TokensSold", (seller, tokenAmount, ethAmount, newPrice) => {
  console.log(`Продажа: ${seller} продал ${tokenAmount} токенов за ${ethAmount} ETH`);
});
```

### 3. Создание фронтенда

```bash
# Создание React приложения
npx create-react-app frontend
cd frontend
npm install ethers @mui/material @emotion/react @emotion/styled
```

## Проверка безопасности

### 1. Аудит кода

```bash
# Проверка линтера
npm run lint

# Проверка форматирования
npm run format

# Запуск всех тестов
npm test
```

### 2. Проверка газовых затрат

```bash
# Отчет по газу
REPORT_GAS=true npx hardhat test
```

### 3. Проверка покрытия

```bash
npx hardhat coverage
```

## Мониторинг

### 1. Настройка алертов

```javascript
// Мониторинг событий
const monitor = async () => {
  const filter = bondingCurve.filters.TokensBought();
  const events = await bondingCurve.queryFilter(filter);
  
  for (const event of events) {
    console.log(`Новая покупка: ${event.args.buyer} - ${ethers.utils.formatEther(event.args.tokenAmount)} токенов`);
  }
};
```

### 2. Отслеживание метрик

- Цена токена
- Объем торгов
- Количество участников
- Резервы казначейства

## Устранение неполадок

### Общие проблемы

1. **Ошибка "insufficient funds"**
   - Убедитесь, что на аккаунте достаточно ETH
   - Проверьте газовые лимиты

2. **Ошибка компиляции**
   - Обновите версию Solidity
   - Проверьте импорты

3. **Ошибка верификации**
   - Проверьте параметры конструктора
   - Убедитесь в правильности ABI

### Логи и отладка

```bash
# Включение детальных логов
DEBUG=hardhat:core:hardhat-network npx hardhat node

# Проверка транзакций
npx hardhat console --network localhost
```

## Резервное копирование

### 1. Сохранение артефактов

```bash
# Копирование артефактов
cp -r artifacts/ backup/
cp -r cache/ backup/
```

### 2. Сохранение конфигурации

```bash
# Сохранение параметров деплоя
cp .env backup/
cp hardhat.config.js backup/
```

## Обновления и миграции

### 1. Обновление контрактов

```bash
# Создание новой версии
npx hardhat compile

# Деплой обновленной версии
npx hardhat run scripts/deploy/deploy.js --network mainnet
```

### 2. Миграция данных

```javascript
// Скрипт миграции
const migrateData = async () => {
  // Логика миграции данных между версиями
};
```
