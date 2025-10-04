import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Grid,
  Alert,
  CircularProgress,
  Divider,
  Chip,
  Paper
} from '@mui/material';
import { ethers } from 'ethers';

const BondingCurveInterface = ({ contract, account, provider }) => {
  const [buyAmount, setBuyAmount] = useState('');
  const [sellAmount, setSellAmount] = useState('');
  const [currentPrice, setCurrentPrice] = useState('0');
  const [buyPrice, setBuyPrice] = useState('0');
  const [sellPrice, setSellPrice] = useState('0');
  const [curveStats, setCurveStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Загрузка данных о кривой
  useEffect(() => {
    if (contract) {
      loadCurveData();
    }
  }, [contract]);

  const loadCurveData = async () => {
    try {
      const price = await contract.getCurrentPrice();
      const stats = await contract.getCurveStats();
      
      setCurrentPrice(ethers.utils.formatEther(price));
      setCurveStats(stats);
    } catch (err) {
      console.error('Ошибка загрузки данных:', err);
    }
  };

  const calculateBuyPrice = async (amount) => {
    if (!amount || amount === '0') {
      setBuyPrice('0');
      return;
    }

    try {
      const tokenAmount = ethers.utils.parseEther(amount);
      const price = await contract.getBuyPrice(tokenAmount);
      setBuyPrice(ethers.utils.formatEther(price));
    } catch (err) {
      console.error('Ошибка расчета цены покупки:', err);
    }
  };

  const calculateSellPrice = async (amount) => {
    if (!amount || amount === '0') {
      setSellPrice('0');
      return;
    }

    try {
      const tokenAmount = ethers.utils.parseEther(amount);
      const price = await contract.getSellPrice(tokenAmount);
      setSellPrice(ethers.utils.formatEther(price));
    } catch (err) {
      console.error('Ошибка расчета цены продажи:', err);
    }
  };

  const handleBuyTokens = async () => {
    if (!buyAmount || buyAmount === '0') {
      setError('Введите количество токенов для покупки');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const tokenAmount = ethers.utils.parseEther(buyAmount);
      const price = await contract.getBuyPrice(tokenAmount);
      
      const tx = await contract.buyTokens(tokenAmount, { value: price });
      await tx.wait();
      
      setSuccess(`Успешно куплено ${buyAmount} токенов за ${ethers.utils.formatEther(price)} ETH`);
      setBuyAmount('');
      setBuyPrice('0');
      await loadCurveData();
    } catch (err) {
      setError(`Ошибка покупки: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSellTokens = async () => {
    if (!sellAmount || sellAmount === '0') {
      setError('Введите количество токенов для продажи');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const tokenAmount = ethers.utils.parseEther(sellAmount);
      
      const tx = await contract.sellTokens(tokenAmount);
      await tx.wait();
      
      setSuccess(`Успешно продано ${sellAmount} токенов`);
      setSellAmount('');
      setSellPrice('0');
      await loadCurveData();
    } catch (err) {
      setError(`Ошибка продажи: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleBuyAmountChange = (e) => {
    const value = e.target.value;
    setBuyAmount(value);
    calculateBuyPrice(value);
  };

  const handleSellAmountChange = (e) => {
    const value = e.target.value;
    setSellAmount(value);
    calculateSellPrice(value);
  };

  if (!contract || !account) {
    return (
      <Alert severity="warning">
        Подключите кошелек для взаимодействия с bonding curve
      </Alert>
    );
  }

  return (
    <Box sx={{ maxWidth: 1200, margin: '0 auto', padding: 3 }}>
      <Typography variant="h4" gutterBottom align="center">
        Linear Bonding Curve Token
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Статистика кривой */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Статистика кривой
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6} md={3}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      Текущая цена
                    </Typography>
                    <Typography variant="h6">
                      {currentPrice} ETH
                    </Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      Проданных токенов
                    </Typography>
                    <Typography variant="h6">
                      {curveStats ? ethers.utils.formatEther(curveStats.tokensSold) : '0'}
                    </Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      Общий резерв
                    </Typography>
                    <Typography variant="h6">
                      {curveStats ? ethers.utils.formatEther(curveStats.totalReserves) : '0'} ETH
                    </Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      Максимальное количество
                    </Typography>
                    <Typography variant="h6">
                      {curveStats ? ethers.utils.formatEther(curveStats.maxTokens) : '0'}
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Покупка токенов */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom color="primary">
                Покупка токенов
              </Typography>
              
              <TextField
                fullWidth
                label="Количество токенов"
                type="number"
                value={buyAmount}
                onChange={handleBuyAmountChange}
                sx={{ mb: 2 }}
                InputProps={{
                  endAdornment: <Chip label="LBT" size="small" />
                }}
              />

              <Paper sx={{ p: 2, mb: 2, bgcolor: 'grey.50' }}>
                <Typography variant="body2" color="text.secondary">
                  Стоимость покупки
                </Typography>
                <Typography variant="h6">
                  {buyPrice} ETH
                </Typography>
              </Paper>

              <Button
                fullWidth
                variant="contained"
                onClick={handleBuyTokens}
                disabled={loading || !buyAmount || buyAmount === '0'}
                startIcon={loading ? <CircularProgress size={20} /> : null}
              >
                {loading ? 'Покупка...' : 'Купить токены'}
              </Button>
            </CardContent>
          </Card>
        </Grid>

        {/* Продажа токенов */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom color="secondary">
                Продажа токенов
              </Typography>
              
              <TextField
                fullWidth
                label="Количество токенов"
                type="number"
                value={sellAmount}
                onChange={handleSellAmountChange}
                sx={{ mb: 2 }}
                InputProps={{
                  endAdornment: <Chip label="LBT" size="small" />
                }}
              />

              <Paper sx={{ p: 2, mb: 2, bgcolor: 'grey.50' }}>
                <Typography variant="body2" color="text.secondary">
                  Сумма к получению
                </Typography>
                <Typography variant="h6">
                  {sellPrice} ETH
                </Typography>
              </Paper>

              <Button
                fullWidth
                variant="contained"
                color="secondary"
                onClick={handleSellTokens}
                disabled={loading || !sellAmount || sellAmount === '0'}
                startIcon={loading ? <CircularProgress size={20} /> : null}
              >
                {loading ? 'Продажа...' : 'Продать токены'}
              </Button>
            </CardContent>
          </Card>
        </Grid>

        {/* Информация о кривой */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Информация о кривой
              </Typography>
              <Typography variant="body2" paragraph>
                Линейная bonding curve описывается формулой: P(x) = slope × x + initialPrice
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={6} md={3}>
                  <Typography variant="body2" color="text.secondary">
                    Наклон кривой
                  </Typography>
                  <Typography variant="body1">
                    {curveStats ? ethers.utils.formatEther(curveStats.slopeParam) : '0'} ETH
                  </Typography>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Typography variant="body2" color="text.secondary">
                    Начальная цена
                  </Typography>
                  <Typography variant="body1">
                    {curveStats ? ethers.utils.formatEther(curveStats.initialPriceParam) : '0'} ETH
                  </Typography>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Typography variant="body2" color="text.secondary">
                    Коэффициент резерва
                  </Typography>
                  <Typography variant="body1">
                    {curveStats ? (curveStats.reserveRatio / 1000).toFixed(3) : '0'}
                  </Typography>
                </Grid>
                <Grid item xs={6} md={3}>
                  <Typography variant="body2" color="text.secondary">
                    Прогресс
                  </Typography>
                  <Typography variant="body1">
                    {curveStats ? 
                      `${((curveStats.tokensSold / curveStats.maxTokens) * 100).toFixed(2)}%` : 
                      '0%'
                    }
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default BondingCurveInterface;
