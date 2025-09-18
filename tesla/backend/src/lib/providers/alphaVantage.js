import axios from 'axios'

const BASE = 'https://www.alphavantage.co/query'

export async function fetchGlobalQuote(symbol, apiKey) {
  const url = `${BASE}?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`
  const { data } = await axios.get(url, { timeout: 10000 })
  const q = data && data['Global Quote']
  if (!q) throw new Error('No quote')
  return {
    symbol: q['01. symbol'],
    price: Number(q['05. price']),
    previousClose: Number(q['08. previous close']),
    change: Number(q['09. change']),
    changePercent: parseFloat(String(q['10. change percent'] || '0').replace('%','')),
    ts: Date.now(),
  }
}

export async function fetchIntraday(symbol, apiKey, interval = '1min', outputSize = 'compact') {
  const url = `${BASE}?function=TIME_SERIES_INTRADAY&symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=${outputSize}&apikey=${encodeURIComponent(apiKey)}`
  const { data } = await axios.get(url, { timeout: 10000 })
  const series = data && data[`Time Series (${interval})`]
  if (!series) throw new Error('No intraday data')
  const points = Object.entries(series)
    .map(([t, o]) => ({
      t: new Date(t).getTime(),
      open: Number(o['1. open']),
      high: Number(o['2. high']),
      low: Number(o['3. low']),
      close: Number(o['4. close']),
      volume: Number(o['5. volume']),
    }))
    .sort((a, b) => a.t - b.t)
  return points
}

