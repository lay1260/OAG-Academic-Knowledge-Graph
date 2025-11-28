import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage5Domains } from '../../services/dataService'

// 学科领域颜色映射（专业科研配色 - ColorBrewer + Scientific）
const domainColors = {
  'Computer Science': '#2E86AB',      // 蓝色系
  'Mathematics': '#A23B72',           // 紫色系
  'Physics': '#F18F01',                // 橙色系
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

const TopicShare = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedYears, setSelectedYears] = useState([2000, 2010, 2020])
  const [mainYear, setMainYear] = useState(2020)

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const domainsData = await getStage5Domains()
      const domainList = (domainsData.list || []).filter(d => d !== 'Other')
      
      // 过滤占比小于1%的领域
      const filteredDomains = domainList.filter(domain => {
        const mainYearData = domainsData.yearly?.[mainYear]
        const share = mainYearData?.shares?.[domain] || 0
        return share >= 0.01 // 至少1%
      })

      // 准备数据：每个年度一个系列
      const series = selectedYears.map((year, yearIdx) => {
        const yearData = domainsData.yearly?.[year]
        const data = filteredDomains.map(domain => {
          const share = yearData?.shares?.[domain] || 0
          return {
            name: domain,
            value: share * 100, // 转换为百分比
            itemStyle: {
              color: domainColors[domain] || '#6C757D',
              opacity: year === mainYear ? 0.85 : 0.4
            }
          }
        })

        return {
          name: `${year}年`,
          type: 'pie',
          radius: [
            `${30 + yearIdx * 15}%`,
            `${40 + yearIdx * 15}%`
          ],
          center: ['50%', '55%'],
          data: data,
          label: {
            show: year === mainYear && isActive,
            formatter: '{b}: {c}%',
            fontSize: isActive ? 11 : 9,
            color: 'rgba(70, 130, 180, 0.9)'
          },
          labelLine: {
            show: year === mainYear && isActive,
            length: 10,
            length2: 5,
            lineStyle: {
              color: 'rgba(135, 206, 250, 0.5)'
            }
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            },
            label: {
              show: true,
              fontSize: 12,
              fontWeight: 'bold'
            }
          }
        }
      })

      const option = {
        backgroundColor: 'transparent',
        title: {
          text: '领域（主题）份额对比',
          left: 'center',
          top: 10,
          textStyle: {
            color: 'rgba(30, 144, 255, 0.9)',
            fontSize: isActive ? 18 : 14
          }
        },
        tooltip: {
          trigger: 'item',
          formatter: function(params) {
            const year = params.seriesName.replace('年', '')
            return `${params.name}<br/>${year}年份额: ${params.value.toFixed(2)}%<br/>占比: ${params.percent}%`
          }
        },
        legend: {
          data: filteredDomains,
          type: 'scroll',
          orient: 'vertical',
          right: isActive ? 10 : 5,
          top: isActive ? '15%' : '10%',
          textStyle: {
            color: 'rgba(70, 130, 180, 0.9)',
            fontSize: isActive ? 11 : 9
          },
          formatter: function(name) {
            // 显示主年度的份额
            const mainYearData = domainsData.yearly?.[mainYear]
            const share = mainYearData?.shares?.[name] || 0
            return `${name}: ${(share * 100).toFixed(1)}%`
          }
        },
        series: series,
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
  }, [isActive, selectedYears, mainYear])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* 年度选择器 */}
      {isActive && (
        <div style={{
          position: 'absolute',
          top: 50,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 10,
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
          justifyContent: 'center'
        }}>
          {[2000, 2005, 2010, 2015, 2020, 2024].map(year => (
            <button
              key={year}
              onClick={() => {
                if (selectedYears.includes(year)) {
                  if (selectedYears.length > 1) {
                    setSelectedYears(selectedYears.filter(y => y !== year))
                  }
                } else if (selectedYears.length < 3) {
                  setSelectedYears([...selectedYears, year].sort())
                }
                setMainYear(year)
              }}
              style={{
                padding: '6px 12px',
                border: 'none',
                borderRadius: '4px',
                background: mainYear === year 
                  ? '#2E86AB' 
                  : selectedYears.includes(year)
                    ? 'rgba(46, 134, 171, 0.5)'
                    : 'rgba(46, 134, 171, 0.2)',
                color: 'white',
                cursor: 'pointer',
                fontSize: '11px',
                transition: 'all 0.3s'
              }}
            >
              {year}
            </button>
          ))}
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

export default TopicShare
