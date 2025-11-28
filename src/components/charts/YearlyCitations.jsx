import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getYearlySummary, getYearOverview, getStage5Domains, getStage6DomainCitations, getStage7DomainCitations, getCitationAge } from '../../services/dataService'

// 学科领域颜色映射（专业科研配色 - ColorBrewer + Scientific）
const domainColors = {
  'Computer Science': '#2E86AB',      // 蓝色系
  'Mathematics': '#A23B72',           // 紫色系
  'Physics': '#F18F01',               // 橙色系
  'Chemistry': '#C73E1D',              // 红色系
  'Biology': '#6A994E',                // 绿色系
  'Medicine': '#BC4749',               // 深红色
  'Public Health': '#06A77D',         // 青绿色
  'Neuroscience': '#7209B7',           // 紫色
  'Pharmacology': '#F77F00',           // 橙红色
  'Psychology': '#FCBF49',             // 黄色
  'Economics': '#D62828',              // 深红
  'Business & Management': '#F77F00',  // 橙色
  'Social Sciences': '#E63946',        // 粉红
  'Environmental Science': '#2A9D8F',  // 青绿
  'Earth & Planetary': '#264653',      // 深绿
  'Astronomy': '#E76F51',              // 珊瑚红
  'Materials Science': '#219EBC',      // 天蓝
  'Energy': '#FFB703',                 // 金黄
  'Electrical Engineering': '#023047', // 深蓝
  'Mechanical Engineering': '#8ECAE6', // 浅蓝
  'Civil Engineering': '#126782',      // 蓝绿
  'Art & Humanities': '#9B5DE5',       // 紫色
  'Other': '#6C757D'                   // 灰色
}

const YearlyCitations = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [citationWindow, setCitationWindow] = useState(5) // 0=即时, 5=5年, 10=10年

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const yearlyData = await getYearlySummary() // 2015-2024
      const yearOverview = await getYearOverview() // 2000-2024 (包含citation_sum_est和avg_citation)
      const domainsData = await getStage5Domains() // 2000-2024
      
      // 根据窗口类型加载Stage7数据
      const windowTypeMap = { 0: 'instant', 5: '5year', 10: '10year' }
      const windowType = windowTypeMap[citationWindow] || 'instant'
      const stage7Data = await getStage7DomainCitations(windowType) // Stage7按窗口的领域引用数据

      const allYears = Array.from({ length: 25 }, (_, i) => 2000 + i)
      // 增加展示的领域，减少Other占比
      const topDomains = [
        'Computer Science', 'Medicine', 'Physics', 'Mathematics', 'Biology',
        'Chemistry', 'Neuroscience', 'Economics', 'Business & Management', 'Environmental Science'
      ]

      const getFromSource = (source, year) => {
        if (!source) return undefined
        const key = String(year)
        return source[key] ?? source[year]
      }
      
      // 计算引用窗口数据（使用Stage7数据）
      const calculateCitationByWindow = (targetYear, window) => {
        const yearStr = String(targetYear)
        const yearData = stage7Data?.yearly?.[yearStr]
        
        if (yearData) {
          // 使用Stage7的领域引用数据求和
          return Object.values(yearData).reduce((sum, d) => {
            return sum + (d.citation_sum_est || 0)
          }, 0)
        }

        // fallback：使用年度引用总量估算
        if (targetYear >= 2015) {
          return getFromSource(yearlyData, targetYear)?.citation_sum_est || 0
        }
        return getFromSource(yearOverview, targetYear)?.citation_sum_est || 0
      }

      // 计算各领域的引用窗口数据（使用Stage7数据）
      const domainSeries = topDomains.map(domain => {
        const data = allYears.map(year => {
          const yearStr = String(year)
          const yearData = stage7Data?.yearly?.[yearStr]
          
          // 直接使用Stage7的领域引用数据
          if (yearData && yearData[domain]) {
            return yearData[domain].citation_sum_est || 0
          }
          return 0
        })
        
        return {
          name: `${domain}新增引用`,
          type: 'bar',
          stack: 'add',
          data: data,
          itemStyle: {
            color: domainColors[domain] || '#9E9E9E'
          }
        }
      })

      // 其他领域（使用Stage7数据）
      const otherData = allYears.map(year => {
        const yearStr = String(year)
        const yearData = stage7Data?.yearly?.[yearStr]
        
        if (yearData && yearData['Other']) {
          return yearData['Other'].citation_sum_est || 0
        }
        
        // 计算其他领域：总引用减去top领域引用
        if (yearData) {
          const topDomainsSum = topDomains.reduce((sum, domain) => {
            return sum + (yearData[domain]?.citation_sum_est || 0)
          }, 0)
          const total = Object.values(yearData).reduce((s, d) => s + (d.citation_sum_est || 0), 0)
          return Math.max(0, total - topDomainsSum)
        }
        return 0
      })

      domainSeries.push({
        name: '其他领域新增引用',
        type: 'bar',
        stack: 'add',
        data: otherData,
        itemStyle: {
          color: '#6C757D'
        }
      })

      // 计算平均引用（使用Stage7数据）
      const avgCitations = allYears.map(year => {
        const yearStr = String(year)
        const yearData = stage7Data?.yearly?.[yearStr]
        
        if (yearData) {
          // 计算加权平均引用（使用Stage7的领域数据）
          let totalCitations = 0
          let totalPapers = 0
          Object.values(yearData).forEach(d => {
            totalCitations += (d.citation_sum_est || 0)
            totalPapers += (d.paper_count_est || 0)
          })
          if (totalPapers > 0) {
            return totalCitations / totalPapers
          }
        }
        
        // fallback：使用窗口引用总数除以论文数
        const totalWindowCitations = calculateCitationByWindow(year, citationWindow)
        let paperCount = 0
        if (year >= 2015) {
          paperCount = getFromSource(yearlyData, year)?.paper_count_est || 0
        } else {
          paperCount = getFromSource(yearOverview, year)?.paper_count_est || 0
        }
        
        if (paperCount > 0) {
          return totalWindowCitations / paperCount
        }
        return 0
      })

      const lineStyleMap = {
        0: { type: 'solid', width: 2 },
        5: { type: 'dashed', width: 2 },
        10: { type: 'dotted', width: 2 }
      }

      const option = {
        backgroundColor: 'transparent',
        title: {
          text: `2000-2024年引用趋势（${citationWindow === 0 ? '即时' : citationWindow + '年'}窗口）`,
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
          formatter: function(params) {
            let result = `${params[0].axisValue}年<br/>`
            params.forEach(item => {
              if (item.seriesName.includes('平均引用')) {
                result += `${item.seriesName}: ${item.value.toFixed(2)}次/篇<br/>`
              } else {
                result += `${item.seriesName}: ${(item.value / 10000).toFixed(1)}万次<br/>`
              }
            })
            return result
          }
        },
        legend: {
          data: [...topDomains.map(d => `${d}新增引用`), '其他领域新增引用', `平均引用（${citationWindow === 0 ? '即时' : citationWindow + '年'}窗口）`],
          top: isActive ? 40 : 30,
          type: 'scroll',
          textStyle: {
            color: 'rgba(70, 130, 180, 0.9)',
            fontSize: isActive ? 12 : 10
          }
        },
        grid: {
          left: '3%',
          right: '8%',
          bottom: isActive ? '12%' : '20%',
          top: isActive ? '20%' : '25%',
          containLabel: true
        },
        xAxis: {
          type: 'category',
          data: allYears,
          axisLine: {
            lineStyle: { color: 'rgba(135, 206, 250, 0.5)' }
          },
          axisLabel: {
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 11 : 9,
            rotate: isActive ? 45 : 45,
            interval: Math.floor(allYears.length / 15)
          }
        },
        yAxis: [
          {
            type: 'value',
            name: '引用数（万次）',
            position: 'left',
            nameTextStyle: {
              color: '#2E86AB',
              fontSize: isActive ? 12 : 10
            },
            axisLine: {
              lineStyle: { color: '#2E86AB' }
            },
            axisLabel: {
              color: 'rgba(70, 130, 180, 0.8)',
              fontSize: isActive ? 11 : 9,
              formatter: (value) => (value / 10000).toFixed(0)
            },
            splitLine: {
              lineStyle: {
                color: 'rgba(135, 206, 250, 0.1)',
                type: 'dashed'
              }
            }
          },
          {
            type: 'value',
            name: '平均引用（次/篇）',
            position: 'right',
            nameTextStyle: {
              color: '#424242',
              fontSize: isActive ? 12 : 10
            },
            axisLine: {
              lineStyle: { color: '#424242' }
            },
            axisLabel: {
              color: 'rgba(70, 130, 180, 0.8)',
              fontSize: isActive ? 11 : 9,
              formatter: (value) => value.toFixed(1)
            }
          }
        ],
        series: [
          ...domainSeries,
          {
            name: `平均引用（${citationWindow === 0 ? '即时' : citationWindow + '年'}窗口）`,
            type: 'line',
            yAxisIndex: 1,
            data: avgCitations,
            lineStyle: {
              color: '#424242',
              ...lineStyleMap[citationWindow]
            },
            symbol: 'circle',
            symbolSize: 6,
            itemStyle: {
              color: '#424242'
            },
            smooth: true
          }
        ],
        animation: true,
        animationDuration: 1000
      }

      chartInstance.current.setOption(option)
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
  }, [isActive, citationWindow])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* 窗口切换按钮 */}
      {isActive && (
        <div style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 10,
          display: 'flex',
          gap: '8px'
        }}>
          <button
            onClick={() => setCitationWindow(0)}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: citationWindow === 0 ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px'
            }}
          >
            即时
          </button>
          <button
            onClick={() => setCitationWindow(5)}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: citationWindow === 5 ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px'
            }}
          >
            5年
          </button>
          <button
            onClick={() => setCitationWindow(10)}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: citationWindow === 10 ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px'
            }}
          >
            10年
          </button>
        </div>
      )}
      <div 
        ref={chartRef} 
        style={{ 
          width: '100%', 
          height: isActive ? '500px' : '200px',
          transition: 'height 0.5s cubic-bezier(0.4, 0, 0.2, 1)'
        }} 
      />
    </div>
  )
}

export default YearlyCitations
