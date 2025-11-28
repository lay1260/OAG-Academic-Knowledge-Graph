import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import 'echarts-wordcloud'
import { getKeywordTrending, getBurstDetection, getStage6KeywordDomainMap } from '../../services/dataService'

const domainColors = {
  'Computer Science': '#2E86AB',
  'Mathematics': '#A23B72',
  'Physics': '#F18F01',
  'Chemistry': '#C73E1D',
  'Biology': '#6A994E',
  'Medicine': '#BC4749',
  'Public Health': '#06A77D',
  'Neuroscience': '#7209B7',
  'Pharmacology': '#F77F00',
  'Psychology': '#FCBF49',
  'Economics': '#D62828',
  'Business & Management': '#F77F00',
  'Social Sciences': '#E63946',
  'Environmental Science': '#2A9D8F',
  'Earth & Planetary': '#264653',
  'Astronomy': '#E76F51',
  'Materials Science': '#219EBC',
  'Energy': '#FFB703',
  'Electrical Engineering': '#023047',
  'Mechanical Engineering': '#8ECAE6',
  'Civil Engineering': '#126782',
  'Art & Humanities': '#9B5DE5',
  Other: '#6C757D'
}

const keywordPalette = [
  '#00E5FF',
  '#FF6F61',
  '#FFD166',
  '#7C83FD',
  '#2DD881',
  '#F45B69',
  '#F9C80E',
  '#6A4C93',
  '#3A86FF',
  '#FF5D8F'
]

const KeywordTimeline = ({ isActive }) => {
  const chartRef = useRef(null)
  const cloudChartRef = useRef(null)
  const chartInstance = useRef(null)
  const cloudChartInstance = useRef(null)
  const seriesRef = useRef([])
  const yearsRef = useRef([])
  const yearRangeRef = useRef({ min: 2000, max: 2000, hasData: false })
  const keywordColorCache = useRef({})
  const cloudKeywordsRef = useRef([])
  const getKeywordDomainRef = useRef(null)

  const [cloudYear, setCloudYear] = useState(null)

  const renderWordCloud = (targetYear) => {
    if (!cloudChartInstance.current) return
    const years = yearsRef.current
    const cloudKeywords = cloudKeywordsRef.current
    const getKeywordDomain = getKeywordDomainRef.current

    if (!years.length || !cloudKeywords.length || targetYear === null || !getKeywordDomain) {
      cloudChartInstance.current.setOption({
        backgroundColor: 'transparent',
        series: [{
          type: 'wordCloud',
          data: [{ name: '暂无数据', value: 1, textStyle: { color: '#6C757D' } }]
        }]
      })
      return
    }
    
    const wordCloudData = cloudKeywords.map(kw => {
      const yearData = (kw.series || []).find(s => s.year === targetYear)
      const value = yearData ? (yearData.count_est || 0) : 0
      const { domain, color } = getKeywordDomain(kw.keyword)
      return {
        name: kw.keyword,
        value: value,
        textStyle: { color: color }
      }
    }).filter(item => item.value > 0)

    cloudChartInstance.current.setOption({
      backgroundColor: 'transparent',
      tooltip: { show: true },
      series: [{
        type: 'wordCloud',
        gridSize: 6,
        sizeRange: [isActive ? 14 : 10, isActive ? 46 : 26],
        rotationRange: [-30, 30],
        textStyle: { fontFamily: 'sans-serif' },
        data: wordCloudData.length ? wordCloudData : [{ name: '暂无数据', value: 1, textStyle: { color: '#6C757D' } }]
      }]
    })
  }

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    if (!cloudChartInstance.current && cloudChartRef.current) {
      cloudChartInstance.current = echarts.init(cloudChartRef.current)
    }

    const loadData = async () => {
      const trending = await getKeywordTrending()
      const burstData = await getBurstDetection()
      const keywordDomainMap = await getStage6KeywordDomainMap()

      const topKeywords = trending?.top || []
      const burstKeywords = (burstData?.keywords || []).filter(k => k.growth_rate > 5)
      const burstMap = new Map()
      burstKeywords.forEach(b => burstMap.set(b.keyword, b.growth_rate))

      const normalizedDomainMap = {}
      Object.entries(keywordDomainMap || {}).forEach(([key, value]) => {
        normalizedDomainMap[key] = value
        normalizedDomainMap[key.toLowerCase()] = value
      })

      const getKeywordDomain = (keyword) => {
        const domain = normalizedDomainMap[keyword] || normalizedDomainMap[keyword.toLowerCase()] || 'Other'
        const baseColor = domain && domain !== 'Other' && domainColors[domain]
          ? domainColors[domain]
          : null
        if (!baseColor) {
          if (!keywordColorCache.current[keyword]) {
            const colorIndex = Object.keys(keywordColorCache.current).length % keywordPalette.length
            keywordColorCache.current[keyword] = keywordPalette[colorIndex]
          }
        }
        const finalColor = baseColor || keywordColorCache.current[keyword]
        return { domain, color: finalColor || '#00E5FF' }
      }

      // 时间轴使用前10个关键词
      const timelineKeywords = topKeywords.slice(0, 10)
      // 词云使用前25个关键词
      const cloudKeywords = topKeywords.slice(0, 25)
      
      // 保存词云关键词和getKeywordDomain函数到ref
      cloudKeywordsRef.current = cloudKeywords
      getKeywordDomainRef.current = getKeywordDomain
      
      const yearSet = new Set()
      const keywordSeries = timelineKeywords.map(kw => {
        const dataMap = new Map()
        ;(kw.series || []).forEach(item => {
          dataMap.set(item.year, item.count_est || 0)
          yearSet.add(item.year)
        })
        return { keyword: kw.keyword, total: kw.total_est || 0, dataMap }
      })

      const sortedYears = Array.from(yearSet).sort((a, b) => a - b)
      const minYear = sortedYears.length ? sortedYears[0] : 2000
      const maxYear = sortedYears.length ? sortedYears[sortedYears.length - 1] : 2000
      const yearLabels = sortedYears.length
        ? Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i)
        : []
      const effectiveYears = yearLabels.length ? yearLabels : [2000]

      const processedSeries = keywordSeries.map(entry => {
        const { domain, color } = getKeywordDomain(entry.keyword)
        const data = effectiveYears.map(year => entry.dataMap.get(year) || 0)
        return {
          name: entry.keyword,
          data,
          total: entry.total,
          domain,
          color,
          burstRate: burstMap.get(entry.keyword)
        }
      })

      seriesRef.current = processedSeries
      yearsRef.current = effectiveYears
      yearRangeRef.current = {
        min: minYear,
        max: maxYear,
        hasData: sortedYears.length > 0
      }

      const maxCount = processedSeries.reduce((max, series) => {
        const localMax = series.data.length ? Math.max(...series.data) : 0
        return Math.max(max, localMax)
      }, 0) || 1

      const timelineOption = {
        backgroundColor: 'transparent',
        title: {
          text: '主题/关键词热度时间轴',
          left: 'center',
          top: 10,
          textStyle: {
            color: 'rgba(30, 144, 255, 0.9)',
            fontSize: isActive ? 18 : 14
          }
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'cross' },
          formatter: (params) => {
            let result = `${params[0].axisValue}年<br/>`
            params.forEach(item => {
              const value = item.value || 0
              result += `${item.seriesName}: ${(value / 1000).toFixed(1)}千次<br/>`
              const series = processedSeries.find(s => s.name === item.seriesName)
              if (series?.burstRate && value === Math.max(...series.data)) {
                result += `突增率: ${series.burstRate.toFixed(1)}x<br/>`
              }
            })
            return result
          }
        },
        legend: {
          data: processedSeries.map(s => s.name),
          top: isActive ? 40 : 30,
          type: 'scroll',
          textStyle: {
            color: 'rgba(70, 130, 180, 0.9)',
            fontSize: isActive ? 11 : 9
          }
        },
        grid: {
          left: '3%',
          right: '4%',
          bottom: isActive ? '12%' : '18%',
          top: isActive ? '22%' : '28%',
          containLabel: true
        },
        xAxis: {
          type: 'category',
          data: effectiveYears,
          axisLine: {
            lineStyle: { color: 'rgba(135, 206, 250, 0.5)' }
          },
          axisLabel: {
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 11 : 9,
            rotate: 45,
            interval: Math.max(1, Math.floor(effectiveYears.length / 15))
          }
        },
        yAxis: {
          type: 'value',
          name: '出现次数（千次）',
          nameTextStyle: {
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 12 : 10
          },
          axisLine: {
            lineStyle: { color: 'rgba(135, 206, 250, 0.5)' }
          },
          axisLabel: {
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 11 : 9,
            formatter: (value) => (value / 1000).toFixed(0)
          },
          splitLine: {
            lineStyle: {
              color: 'rgba(135, 206, 250, 0.1)',
              type: 'dashed'
            }
          }
        },
        series: processedSeries.map(series => {
          const localMax = series.data.length ? Math.max(...series.data) : 0
          const lineWidth = Math.max(1.3, Math.min(3.8, (localMax / maxCount) * 3.8))
          return {
            name: series.name,
            type: 'line',
            data: series.data,
            smooth: true,
            lineStyle: {
              width: lineWidth,
              color: series.color
            },
            itemStyle: {
              color: series.color
            },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: `${series.color}55` },
                { offset: 1, color: `${series.color}08` }
              ])
            },
            symbol: 'circle',
            symbolSize: 5,
            markPoint: series.burstRate ? {
              data: [
                {
                  name: '突增',
                  coord: [effectiveYears[series.data.indexOf(localMax)], localMax],
                  symbol: 'triangle',
                  symbolSize: 14,
                  itemStyle: { color: series.color },
                  label: {
                    show: true,
                    formatter: `+${series.burstRate.toFixed(1)}x`,
                    fontSize: 10,
                    color: series.color
                  }
                }
              ]
            } : undefined
          }
        }),
        animation: true,
        animationDuration: 1000
      }

      chartInstance.current.setOption(timelineOption)

      if (sortedYears.length) {
        const desiredYear = cloudYear !== null && cloudYear >= minYear && cloudYear <= maxYear
          ? cloudYear
          : maxYear
        if (desiredYear !== cloudYear) {
          setCloudYear(desiredYear)
        } else {
          renderWordCloud(desiredYear)
        }
      } else {
        renderWordCloud(null)
      }
    }

    loadData()

    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
      if (cloudChartInstance.current) {
        cloudChartInstance.current.resize()
      }
    }

    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [isActive])

  useEffect(() => {
    if (cloudYear === null) return
    renderWordCloud(cloudYear)
  }, [cloudYear, isActive])

  const cloudHeight = isActive ? 140 : 90
  const timelineHeight = isActive ? 360 : 180
  const { min: sliderMin, max: sliderMax, hasData } = yearRangeRef.current
  const sliderValue = cloudYear ?? sliderMax

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {isActive && hasData && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            color: 'rgba(70, 130, 180, 0.9)',
            fontSize: '12px'
          }}
        >
          <span>词云年份：{sliderValue || '--'}</span>
          <input
            type="range"
            min={sliderMin}
            max={sliderMax}
            value={sliderValue}
            onChange={(e) => setCloudYear(Number(e.target.value))}
            style={{ width: '200px' }}
          />
        </div>
      )}

      <div
        ref={cloudChartRef}
        style={{
          width: '100%',
          height: `${cloudHeight}px`
        }}
      />
      <div
        ref={chartRef}
        style={{
          width: '100%',
          height: `${timelineHeight}px`,
          flex: 1
        }}
      />
    </div>
  )
}

export default KeywordTimeline

