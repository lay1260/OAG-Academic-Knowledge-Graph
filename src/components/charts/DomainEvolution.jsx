import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage5Domains, getStage8SampleCounts } from '../../services/dataService'

// 学科领域颜色映射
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
  'Other': '#6C757D'
}

// 计算置信区间
function calculateConfidenceInterval(sampleCount, estimatedCount, sampleRate) {
  if (sampleCount <= 0 || sampleRate <= 0) {
    return { lower: estimatedCount, upper: estimatedCount, margin: 0 }
  }
  
  const standardError = Math.sqrt(sampleCount) / sampleRate
  const margin = 1.96 * standardError
  
  return {
    lower: Math.max(0, estimatedCount - margin),
    upper: estimatedCount + margin,
    margin: margin
  }
}

const DomainEvolution = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [domainA, setDomainA] = useState('Medicine')
  const [domainB, setDomainB] = useState('Public Health')
  const [showConfidence, setShowConfidence] = useState(true)

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const domainsData = await getStage5Domains()
      const sampleData = await getStage8SampleCounts()
      
      if (!domainsData) {
        console.warn('数据加载失败')
        return
      }

      const years = Array.from({ length: 25 }, (_, i) => 2000 + i)
      const domainList = domainsData.list || []

      // 准备数据
      const dataA = []
      const dataB = []
      const diffData = []
      const confidenceA = { upper: [], lower: [] }
      const confidenceB = { upper: [], lower: [] }
      const turningPoints = []

      let prevA = 0
      let prevB = 0

      years.forEach((year, idx) => {
        const yearData = domainsData.yearly?.[year]
        const sampleYearData = sampleData?.domains?.yearly?.[year]
        const sampleRate = sampleData?.meta?.sample_rate || 0.01

        const countA = yearData?.counts?.[domainA] || 0
        const countB = yearData?.counts?.[domainB] || 0

        dataA.push(countA)
        dataB.push(countB)
        diffData.push(countA - countB)

        // 计算置信区间
        if (showConfidence && sampleYearData) {
          const sampleA = sampleYearData.counts_sample?.[domainA] || 0
          const sampleB = sampleYearData.counts_sample?.[domainB] || 0

          const ciA = calculateConfidenceInterval(sampleA, countA, sampleRate)
          const ciB = calculateConfidenceInterval(sampleB, countB, sampleRate)

          confidenceA.upper.push(ciA.upper)
          confidenceA.lower.push(ciA.lower)
          confidenceB.upper.push(ciB.upper)
          confidenceB.lower.push(ciB.lower)
        }

        // 检测转折点（增长率>50%）
        if (idx > 0) {
          const growthA = prevA > 0 ? ((countA - prevA) / prevA) * 100 : 0
          const growthB = prevB > 0 ? ((countB - prevB) / prevB) * 100 : 0

          if (growthB > 50) {
            turningPoints.push({
              name: `${domainB}爆发`,
              coord: [year, countB],
              value: `${growthB.toFixed(0)}%`,
              itemStyle: { color: domainColors[domainB] }
            })
          }
        }

        prevA = countA
        prevB = countB
      })

      const series = [
        // 领域A趋势线
        {
          name: domainA,
          type: 'line',
          yAxisIndex: 0,
          data: dataA,
          lineStyle: { color: domainColors[domainA] || '#D32F2F', width: 3, type: 'solid' },
          symbol: 'circle',
          symbolSize: 6,
          areaStyle: showConfidence ? {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(211, 47, 47, 0.3)' },
              { offset: 1, color: 'rgba(211, 47, 47, 0)' }
            ])
          } : undefined,
          markPoint: turningPoints.length > 0 ? {
            data: turningPoints,
            itemStyle: { borderColor: '#fff', borderWidth: 2 },
            label: { formatter: '{b}\n{value}' }
          } : undefined
        },
        // 领域B趋势线
        {
          name: domainB,
          type: 'line',
          yAxisIndex: 0,
          data: dataB,
          lineStyle: { color: domainColors[domainB] || '#FF9800', width: 3, type: 'dashed' },
          symbol: 'circle',
          symbolSize: 6,
          areaStyle: showConfidence ? {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(255, 152, 0, 0.3)' },
              { offset: 1, color: 'rgba(255, 152, 0, 0)' }
            ])
          } : undefined
        },
        // 差异值柱状图
        {
          name: '差异值',
          type: 'bar',
          yAxisIndex: 1,
          data: diffData,
          itemStyle: {
            color: (params) => params.value > 0 ? '#FFCDD2' : '#FFE0B2'
          },
          label: {
            show: isActive,
            position: (params) => params.value > 0 ? 'top' : 'bottom',
            formatter: (params) => {
              const val = params.value / 10000
              return `${params.value > 0 ? '+' : ''}${val.toFixed(1)}万`
            },
            fontSize: 10
          }
        }
      ]

      // 添加置信区间（如果启用）
      if (showConfidence && confidenceA.upper.length > 0) {
        series.push({
          name: `${domainA}置信区间`,
          type: 'line',
          yAxisIndex: 0,
          data: confidenceA.upper,
          lineStyle: { opacity: 0 },
          symbol: 'none',
          stack: 'confidenceA'
        }, {
          name: `${domainA}置信区间下`,
          type: 'line',
          yAxisIndex: 0,
          data: confidenceA.lower.map((lower, i) => confidenceA.upper[i] - lower),
          lineStyle: { opacity: 0 },
          areaStyle: {
            color: 'rgba(211, 47, 47, 0.1)'
          },
          stack: 'confidenceA',
          symbol: 'none'
        })
      }

      const option = {
        backgroundColor: 'transparent',
        tooltip: {
          trigger: 'axis',
          formatter: (params) => {
            const year = params[0].axisValue
            const countA = params[0].value
            const countB = params[1].value
            const diff = params[2].value
            return `<div>${year}年</div>
                    <div>${domainA}：${countA.toLocaleString()}篇</div>
                    <div>${domainB}：${countB.toLocaleString()}篇</div>
                    <div>差异：${diff > 0 ? '+' : ''}${diff.toLocaleString()}篇</div>`
          }
        },
        legend: {
          data: [domainA, domainB, '差异值'],
          top: isActive ? 10 : 5,
          textStyle: {
            fontSize: isActive ? 12 : 10
          }
        },
        grid: {
          left: isActive ? '8%' : '6%',
          right: isActive ? '12%' : '8%',
          top: isActive ? '18%' : '20%',
          bottom: isActive ? '18%' : '25%',
          containLabel: true
        },
        xAxis: {
          type: 'category',
          data: years,
          axisLabel: {
            interval: 2,
            fontSize: isActive ? 11 : 9
          }
        },
        yAxis: [
          {
            type: 'value',
            name: '论文数（估算）',
            min: 0,
            axisLine: { color: domainColors[domainA] || '#D32F2F' },
            axisLabel: {
              fontSize: isActive ? 11 : 9
            }
          },
          {
            type: 'value',
            name: '差异值（A-B）',
            position: 'right',
            axisLine: { color: domainColors[domainB] || '#FF9800' },
            axisLabel: {
              fontSize: isActive ? 11 : 9
            }
          }
        ],
        series: series
      }

      chartInstance.current.setOption(option, true)
    }

    loadData()

    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
    }

    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [isActive, domainA, domainB, showConfidence])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {isActive && (
        <div style={{ 
          position: 'absolute', 
          top: 10, 
          left: 10, 
          zIndex: 10,
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap'
        }}>
          <select
            value={domainA}
            onChange={(e) => setDomainA(e.target.value)}
            style={{
              padding: '5px 10px',
              fontSize: '12px',
              border: '1px solid #ddd',
              borderRadius: '4px'
            }}
          >
            {Object.keys(domainColors).filter(d => d !== 'Other').map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <span style={{ lineHeight: '30px', fontSize: '12px' }}>vs</span>
          <select
            value={domainB}
            onChange={(e) => setDomainB(e.target.value)}
            style={{
              padding: '5px 10px',
              fontSize: '12px',
              border: '1px solid #ddd',
              borderRadius: '4px'
            }}
          >
            {Object.keys(domainColors).filter(d => d !== 'Other' && d !== domainA).map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <label style={{ lineHeight: '30px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <input
              type="checkbox"
              checked={showConfidence}
              onChange={(e) => setShowConfidence(e.target.checked)}
            />
            显示置信区间
          </label>
        </div>
      )}

      <div ref={chartRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}

export default DomainEvolution

