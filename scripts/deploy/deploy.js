const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Начинаем деплой Bonding Curve Token...");

  // Получаем аккаунт деплоя
  const [deployer] = await ethers.getSigners();
  console.log("📝 Деплой с аккаунта:", deployer.address);
  console.log("💰 Баланс аккаунта:", ethers.utils.formatEther(await deployer.getBalance()), "ETH");

  // Параметры токена
  const TOKEN_NAME = "LinearBondingToken";
  const TOKEN_SYMBOL = "LBT";
  const SLOPE = ethers.utils.parseEther("0.001"); // 0.001 ETH за токен
  const INITIAL_PRICE = ethers.utils.parseEther("0.1"); // 0.1 ETH начальная цена
  const MAX_SUPPLY = ethers.utils.parseEther("1000"); // 1000 токенов максимум
  const RESERVE_RATIO = 1000; // 1.000

  console.log("\n📊 Параметры токена:");
  console.log("  Название:", TOKEN_NAME);
  console.log("  Символ:", TOKEN_SYMBOL);
  console.log("  Наклон кривой:", ethers.utils.formatEther(SLOPE), "ETH");
  console.log("  Начальная цена:", ethers.utils.formatEther(INITIAL_PRICE), "ETH");
  console.log("  Максимальное количество:", ethers.utils.formatEther(MAX_SUPPLY));
  console.log("  Коэффициент резерва:", RESERVE_RATIO);

  // Деплой Treasury
  console.log("\n🏦 Деплой Treasury...");
  const Treasury = await ethers.getContractFactory("Treasury");
  const treasury = await Treasury.deploy();
  await treasury.deployed();
  console.log("✅ Treasury деплоен по адресу:", treasury.address);

  // Деплой LinearBondingCurve
  console.log("\n📈 Деплой LinearBondingCurve...");
  const LinearBondingCurve = await ethers.getContractFactory("LinearBondingCurve");
  const bondingCurve = await LinearBondingCurve.deploy(
    TOKEN_NAME,
    TOKEN_SYMBOL,
    SLOPE,
    INITIAL_PRICE,
    MAX_SUPPLY,
    RESERVE_RATIO,
    treasury.address
  );
  await bondingCurve.deployed();
  console.log("✅ LinearBondingCurve деплоен по адресу:", bondingCurve.address);

  // Проверяем начальное состояние
  console.log("\n🔍 Проверка начального состояния:");
  const currentPrice = await bondingCurve.getCurrentPrice();
  const totalTokensSold = await bondingCurve.totalTokensSold();
  const totalReserve = await bondingCurve.totalReserve();
  const maxSupply = await bondingCurve.maxSupply();

  console.log("  Текущая цена:", ethers.utils.formatEther(currentPrice), "ETH");
  console.log("  Проданных токенов:", ethers.utils.formatEther(totalTokensSold));
  console.log("  Общий резерв:", ethers.utils.formatEther(totalReserve), "ETH");
  console.log("  Максимальное количество:", ethers.utils.formatEther(maxSupply));

  // Тестируем покупку токенов
  console.log("\n🧪 Тестируем покупку токенов...");
  const testTokenAmount = ethers.utils.parseEther("10");
  const buyPrice = await bondingCurve.getBuyPrice(testTokenAmount);
  
  console.log("  Покупаем:", ethers.utils.formatEther(testTokenAmount), "токенов");
  console.log("  Цена покупки:", ethers.utils.formatEther(buyPrice), "ETH");

  // Покупаем токены
  const tx = await bondingCurve.buyTokens(testTokenAmount, { value: buyPrice });
  await tx.wait();
  
  console.log("✅ Покупка выполнена успешно!");
  
  // Проверяем состояние после покупки
  const newCurrentPrice = await bondingCurve.getCurrentPrice();
  const newTotalTokensSold = await bondingCurve.totalTokensSold();
  const newTotalReserve = await bondingCurve.totalReserve();
  const tokenBalance = await bondingCurve.balanceOf(deployer.address);

  console.log("\n📊 Состояние после покупки:");
  console.log("  Новая цена:", ethers.utils.formatEther(newCurrentPrice), "ETH");
  console.log("  Проданных токенов:", ethers.utils.formatEther(newTotalTokensSold));
  console.log("  Общий резерв:", ethers.utils.formatEther(newTotalReserve), "ETH");
  console.log("  Баланс токенов:", ethers.utils.formatEther(tokenBalance));

  // Тестируем продажу токенов
  console.log("\n🧪 Тестируем продажу токенов...");
  const sellAmount = ethers.utils.parseEther("5");
  const sellPrice = await bondingCurve.getSellPrice(sellAmount);
  
  console.log("  Продаем:", ethers.utils.formatEther(sellAmount), "токенов");
  console.log("  Цена продажи:", ethers.utils.formatEther(sellPrice), "ETH");

  // Продаем токены
  const sellTx = await bondingCurve.sellTokens(sellAmount);
  await sellTx.wait();
  
  console.log("✅ Продажа выполнена успешно!");

  // Проверяем финальное состояние
  const finalCurrentPrice = await bondingCurve.getCurrentPrice();
  const finalTotalTokensSold = await bondingCurve.totalTokensSold();
  const finalTotalReserve = await bondingCurve.totalReserve();
  const finalTokenBalance = await bondingCurve.balanceOf(deployer.address);

  console.log("\n📊 Финальное состояние:");
  console.log("  Финальная цена:", ethers.utils.formatEther(finalCurrentPrice), "ETH");
  console.log("  Проданных токенов:", ethers.utils.formatEther(finalTotalTokensSold));
  console.log("  Общий резерв:", ethers.utils.formatEther(finalTotalReserve), "ETH");
  console.log("  Баланс токенов:", ethers.utils.formatEther(finalTokenBalance));

  // Сохраняем адреса контрактов
  const deploymentInfo = {
    network: await deployer.provider.getNetwork(),
    deployer: deployer.address,
    treasury: treasury.address,
    bondingCurve: bondingCurve.address,
    tokenName: TOKEN_NAME,
    tokenSymbol: TOKEN_SYMBOL,
    slope: SLOPE.toString(),
    initialPrice: INITIAL_PRICE.toString(),
    maxSupply: MAX_SUPPLY.toString(),
    reserveRatio: RESERVE_RATIO,
    deploymentTime: new Date().toISOString()
  };

  console.log("\n📋 Информация о деплое:");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  console.log("\n🎉 Деплой завершен успешно!");
  console.log("\n📝 Следующие шаги:");
  console.log("  1. Проверьте контракты на блокчейн-эксплорере");
  console.log("  2. Верифицируйте исходный код");
  console.log("  3. Настройте мониторинг");
  console.log("  4. Создайте фронтенд для взаимодействия");

  return deploymentInfo;
}

// Запуск деплоя
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Ошибка при деплое:", error);
    process.exit(1);
  });
