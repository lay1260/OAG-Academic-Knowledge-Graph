import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage5Domains, getStage6DomainCitations } from '../../services/dataService'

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

const CrossDomainRose = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedYear, setSelectedYear] = useState(2024)
  const [viewMode, setViewMode] = useState('dual') // 'dual', 'paper', 'citation', 'efficiency'

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const domainsData = await getStage5Domains()
      const citationsData = await getStage6DomainCitations()
      
      if (!domainsData) {
        console.warn('数据加载失败')
        return
      }

      const yearData = domainsData.yearly?.[selectedYear]
      const citationYearData = citationsData?.yearly?.[selectedYear]
      
      if (!yearData) return

      const domainList = (domainsData.list || []).filter(d => d !== 'Other')
      const totalPapers = yearData.total || 0
      
      // Stage6数据结构：yearly[year][domain] = { citation_sum_est, paper_count_est, avg_citation }
      const totalCitations = Object.values(citationYearData || {}).reduce((sum, d) => {
        if (typeof d === 'object' && d.citation_sum_est) {
          return sum + (d.citation_sum_est || 0)
        }
        return sum
      }, 0)

      // 准备数据，过滤占比<1%的领域
      const data = domainList
        .filter(domain => {
          const count = yearData.counts?.[domain] || 0
          return (count / totalPapers) >= 0.01
        })
        .map(domain => {
          const paperCount = yearData.counts?.[domain] || 0
          // Stage6数据结构：yearly[year][domain] 是一个对象
          const domainCitationData = citationYearData?.[domain]
          const citationSum = (typeof domainCitationData === 'object' && domainCitationData?.citation_sum_est) 
            ? domainCitationData.citation_sum_est 
            : 0
          const paperRatio = totalPapers > 0 ? paperCount / totalPapers : 0
          const citationRatio = totalCitations > 0 ? citationSum / totalCitations : 0
          const efficiency = paperCount > 0 ? citationSum / paperCount : 0

          return {
            name: domain,
            paperCount,
            citationSum,
            paperRatio,
            citationRatio,
            efficiency,
            itemStyle: {
              color: domainColors[domain] || '#6C757D'
            }
          }
        })

      // 根据viewMode准备系列数据
      let innerSeries = null
      let outerSeries = null

      if (viewMode === 'dual') {
        // 双维度：内层论文数，外层引用数
        innerSeries = {
          type: 'pie',
          radius: ['20%', '50%'],
          center: ['50%', '50%'],
          roseType: 'radius',
          label: { show: false },
          labelLine: { show: false },
          data: data.map(d => ({
            name: d.name,
            value: d.paperRatio,
            ...d
          })),
          itemStyle: {
            opacity: 0.8,
            borderColor: '#fff',
            borderWidth: 1
          }
        }
        outerSeries = {
          type: 'pie',
          radius: ['60%', '90%'],
          center: ['50%', '50%'],
          roseType: 'radius',
          label: { show: false },
          labelLine: { show: false },
          data: data.map(d => ({
            name: d.name,
            value: d.citationRatio,
            ...d
          })),
          itemStyle: {
            opacity: 0.6,
            borderColor: '#fff',
            borderWidth: 1
          }
        }
      } else if (viewMode === 'paper') {
        innerSeries = {
          type: 'pie',
          radius: ['20%', '90%'],
          center: ['50%', '50%'],
          roseType: 'radius',
          label: { show: isActive },
          labelLine: { show: isActive },
          data: data.map(d => ({
            name: d.name,
            value: d.paperRatio,
            ...d
          })),
          itemStyle: {
            opacity: 0.8,
            borderColor: '#fff',
            borderWidth: 1
          }
        }
      } else if (viewMode === 'citation') {
        outerSeries = {
          type: 'pie',
          radius: ['20%', '90%'],
          center: ['50%', '50%'],
          roseType: 'radius',
          label: { show: isActive },
          labelLine: { show: isActive },
          data: data.map(d => ({
            name: d.name,
            value: d.citationRatio,
            ...d
          })),
          itemStyle: {
            opacity: 0.8,
            borderColor: '#fff',
            borderWidth: 1
          }
        }
      } else if (viewMode === 'efficiency') {
        const maxEfficiency = Math.max(...data.map(d => d.efficiency), 1)
        innerSeries = {
          type: 'pie',
          radius: ['20%', '90%'],
          center: ['50%', '50%'],
          roseType: 'radius',
          label: { show: isActive },
          labelLine: { show: isActive },
          data: data.map(d => ({
            name: d.name,
            value: d.efficiency,
            ...d
          })),
          itemStyle: {
            color: (params) => {
              const efficiency = params.data.efficiency
              const ratio = efficiency / maxEfficiency
              // 使用红绿渐变：低效率→红色，高效率→绿色
              const r = Math.floor(255 * (1 - ratio))
              const g = Math.floor(255 * ratio)
              return `rgb(${r}, ${g}, 0)`
            },
            opacity: 0.8,
            borderColor: '#fff',
            borderWidth: 1
          }
        }
      }

      const series = []
      if (innerSeries) series.push(innerSeries)
      if (outerSeries) series.push(outerSeries)

      const option = {
        backgroundColor: 'transparent',
        title: {
          text: `跨学科领域双维度占比 (${selectedYear}年)`,
          left: 'center',
          top: isActive ? 15 : 10,
          textStyle: {
            fontSize: isActive ? 16 : 12,
            color: '#333'
          }
        },
        grid: {
          left: isActive ? '5%' : '3%',
          right: isActive ? '5%' : '3%',
          top: isActive ? '20%' : '25%',
          bottom: isActive ? '20%' : '30%',
          containLabel: false
        },
        tooltip: {
          trigger: 'item',
          formatter: (params) => {
            const d = params.data
            return `${d.name}<br/>
                    论文数占比：${(d.paperRatio * 100).toFixed(1)}%<br/>
                    引用数占比：${(d.citationRatio * 100).toFixed(1)}%<br/>
                    引用效率：${d.efficiency?.toFixed(1) || 0}次/篇`
          }
        },
        legend: {
          show: isActive && viewMode !== 'efficiency',
          data: data.map(d => d.name),
          bottom: 20,
          orient: 'horizontal',
          type: 'scroll',
          textStyle: {
            fontSize: 10
          }
        },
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
  }, [isActive, selectedYear, viewMode])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {isActive && (
        <div style={{ 
          position: 'absolute', 
          top: 10, 
          right: 10, 
          zIndex: 10,
          display: 'flex',
          gap: '5px',
          flexWrap: 'wrap'
        }}>
          {['dual', 'paper', 'citation', 'efficiency'].map(mode => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              style={{
                padding: '5px 10px',
                fontSize: '11px',
                backgroundColor: viewMode === mode ? '#2E86AB' : '#f0f0f0',
                color: viewMode === mode ? '#fff' : '#333',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              {mode === 'dual' ? '双维度' : mode === 'paper' ? '论文数' : mode === 'citation' ? '引用数' : '引用效率'}
            </button>
          ))}
        </div>
      )}
      
      <div style={{ 
        position: 'absolute', 
        bottom: 10, 
        left: '50%', 
        transform: 'translateX(-50%)',
        zIndex: 10,
        display: 'flex',
        gap: '10px',
        alignItems: 'center'
      }}>
        <input
          type="range"
          min="2000"
          max="2024"
          value={selectedYear}
          onChange={(e) => setSelectedYear(parseInt(e.target.value))}
          style={{ width: isActive ? '200px' : '150px' }}
        />
        <span style={{ fontSize: '12px', color: '#666' }}>{selectedYear}</span>
      </div>

      <div ref={chartRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}

export default CrossDomainRose

