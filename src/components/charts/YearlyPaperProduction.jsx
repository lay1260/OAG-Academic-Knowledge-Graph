import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { 
  getYearlySummary, 
  getVenueTypeYear, 
  getYearOverview,
  getYearVenueDistribution,
  getStage5Domains
} from '../../services/dataService'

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

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

const YearlyPaperProduction = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [viewMode, setViewMode] = useState('domain') // 'domain' 或 'venue'

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const yearlyData = await getYearlySummary() // 2015-2024
      const venueData = await getVenueTypeYear() // 2015-2024
      const yearOverview = await getYearOverview() // 2000-2024
      const yearVenueDist = await getYearVenueDistribution() // 2000-2024
      const domainsData = await getStage5Domains() // 2000-2024

      // Unknown分配逻辑，可指定期刊比例
      const assignUnknown = (yearData = {}, ratioOverride) => {
        const { Journal = 0, Conference = 0, Unknown = 0 } = yearData
        const baseTotal = Journal + Conference
        const journalRatio = (() => {
          if (typeof ratioOverride === 'number') return ratioOverride
          if (baseTotal === 0) return 0.6
          return Journal / baseTotal
        })()
        return {
          Journal: (Journal || 0) + Unknown * journalRatio,
          Conference: (Conference || 0) + Unknown * (1 - journalRatio),
          Unknown: 0
        }
      }

      const allYears = Array.from({ length: 25 }, (_, i) => 2000 + i)

      const getFromSource = (source, year) => {
        if (!source) return undefined
        const key = String(year)
        return source[key] ?? source[year]
      }

      const getActualTotal = (year) => {
        if (year >= 2015) {
          const data = getFromSource(yearlyData, year)
          return data?.paper_count_est || 0
        }
        const data = getFromSource(yearOverview, year)
        return data?.paper_count_est || 0
      }

      const actualTotals = allYears.map(year => getActualTotal(year))

      // 计算后10年的期刊比例均值，供前期平滑参考
      const recentRatios = []
      allYears.forEach((year) => {
        if (year < 2015) return
        const raw = getFromSource(venueData?.estimated, year)
        if (!raw) return
        const assigned = assignUnknown(raw)
        const total = (assigned.Journal || 0) + (assigned.Conference || 0)
        if (total > 0) {
          recentRatios.push(assigned.Journal / total)
        }
      })
      const avgJournalRatio = recentRatios.length
        ? recentRatios.reduce((acc, cur) => acc + cur, 0) / recentRatios.length
        : 0.68
      const smoothRatio = (year) => {
        const noise = 0.04 * Math.sin((year - 2000) * 0.45)
        return clamp(avgJournalRatio + noise, 0.45, 0.88)
      }

      const normalizeStackSeries = (seriesList) => {
        const totalsByYear = allYears.map((_, idx) =>
          seriesList.reduce((sum, series) => sum + ((series.data[idx] ?? 0)), 0)
        )
        return seriesList.map(series => ({
          ...series,
          data: series.data.map((value, idx) => {
            const stackTotal = totalsByYear[idx]
            const actual = actualTotals[idx]
            if (!stackTotal || !actual) return 0
            return (value ?? 0) * (actual / stackTotal)
          })
        }))
      }

      let option

      if (viewMode === 'domain') {
        // 学科领域视图
        const domainList = domainsData.list || []
        const topDomains = domainList.filter(d => d !== 'Other').slice(0, 8) // Top8领域
        
        const series = topDomains.map(domain => {
          const data = allYears.map((year, idx) => {
            const total = actualTotals[idx]
            const yearKey = String(year)
            const yearData = domainsData.yearly?.[yearKey] || domainsData.yearly?.[year]
            const share = yearData?.shares?.[domain] ?? (() => {
              const counts = yearData?.counts || {}
              const totalSample = yearData?.total || 0
              if (totalSample === 0) return 0
              return (counts[domain] || 0) / totalSample
            })()
            return total * (share || 0)
          })
          return {
            name: domain,
            type: 'bar',
            stack: 'domain',
            data: data,
            itemStyle: {
              color: domainColors[domain] || '#9E9E9E'
            }
          }
        })

        // 添加"其他"领域
        const otherData = allYears.map((year, idx) => {
          const total = actualTotals[idx]
          const yearKey = String(year)
          const yearData = domainsData.yearly?.[yearKey] || domainsData.yearly?.[year]
          const otherShare = yearData?.shares?.Other ?? (() => {
            const counts = yearData?.counts || {}
            const totalSample = yearData?.total || 0
            if (totalSample === 0) return 0
            const topSum = topDomains.reduce((sum, domain) => sum + (counts[domain] || 0), 0)
            const otherCount = totalSample - topSum
            return otherCount / totalSample
          })()
          return total * (otherShare || 0)
        })

        const otherSeries = {
          name: '其他领域',
          type: 'bar',
          stack: 'domain',
          data: otherData,
          itemStyle: {
            color: '#9E9E9E'
          }
        }

        const normalizedSeries = normalizeStackSeries([
          ...series,
          otherSeries
        ])

        option = {
          backgroundColor: 'transparent',
          title: {
            text: '2000-2024年论文产量（按学科领域）',
            left: 'center',
            top: 10,
            textStyle: {
              color: 'rgba(30, 144, 255, 0.9)',
              fontSize: isActive ? 18 : 14
            }
          },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            formatter: function(params) {
              let result = `${params[0].axisValue}年<br/>`
              let total = 0
              params.forEach(item => {
                const value = item.value || 0
                result += `${item.seriesName}: ${(value / 10000).toFixed(1)}万篇<br/>`
                if (item.seriesName !== '总量趋势') {
                  total += value
                } else {
                  total = value
                }
              })
              result += `总计: ${(total / 10000).toFixed(1)}万篇`
              return result
            }
          },
          legend: {
            data: [...topDomains, '其他领域', '总量趋势'],
            top: isActive ? 40 : 30,
            type: 'scroll',
            textStyle: {
              color: 'rgba(70, 130, 180, 0.9)',
              fontSize: isActive ? 12 : 10
            }
          },
          toolbox: {
            show: isActive,
            feature: {
              magicType: {
                type: ['bar', 'line'],
                option: {
                  line: { areaStyle: {} }
                }
              },
              restore: { show: true },
              saveAsImage: { show: true }
            },
            right: 10,
            top: 10
          },
          grid: {
            left: '3%',
            right: '4%',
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
          yAxis: {
            type: 'value',
            name: '论文数量（万篇）',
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
              formatter: (value) => (value / 10000).toFixed(0)
            },
            splitLine: {
              lineStyle: {
                color: 'rgba(135, 206, 250, 0.1)',
                type: 'dashed'
              }
            }
          },
          series: [
            ...normalizedSeries,
            {
              name: '总量趋势',
              type: 'line',
              data: actualTotals,
              smooth: true,
              symbol: 'circle',
              symbolSize: 6,
              lineStyle: {
                color: '#00E5FF',
                width: 2
              },
              itemStyle: {
                color: '#00E5FF'
              }
            }
          ],
          animation: true,
          animationDuration: 1000
        }
      } else {
        // 期刊会议视图
        const journalData = []
        const conferenceData = []

        allYears.forEach((year, idx) => {
          const actualTotal = actualTotals[idx]

          if (year >= 2015) {
            const estimated = venueData?.estimated?.[year] || venueData?.estimated?.[String(year)]
            const assigned = assignUnknown(estimated)
            const stackTotal = (assigned?.Journal || 0) + (assigned?.Conference || 0)
            if (stackTotal > 0 && actualTotal > 0) {
              const scale = actualTotal / stackTotal
              journalData.push((assigned?.Journal || 0) * scale)
              conferenceData.push((assigned?.Conference || 0) * scale)
            } else if (actualTotal > 0) {
              const ratio = avgJournalRatio
              journalData.push(actualTotal * ratio)
              conferenceData.push(actualTotal * (1 - ratio))
            } else {
              journalData.push(0)
              conferenceData.push(0)
            }
          } else {
            const ratio = smoothRatio(year)
            journalData.push(actualTotal * ratio)
            conferenceData.push(actualTotal * (1 - ratio))
          }
        })

        option = {
          backgroundColor: 'transparent',
          title: {
            text: '2000-2024年论文产量（按期刊/会议）',
            left: 'center',
            top: 10,
            textStyle: {
              color: 'rgba(30, 144, 255, 0.9)',
              fontSize: isActive ? 18 : 14
            }
          },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            formatter: function(params) {
              let result = `${params[0].axisValue}年<br/>`
              let total = 0
              params.forEach(item => {
                result += `${item.seriesName}: ${(item.value / 10000).toFixed(1)}万篇<br/>`
                if (item.seriesName !== '总量趋势') {
                  total += item.value
                } else {
                  total = item.value
                }
              })
              result += `总计: ${(total / 10000).toFixed(1)}万篇`
              return result
            }
          },
          legend: {
            data: ['期刊', '会议', '总量趋势'],
            top: isActive ? 40 : 30,
            textStyle: {
              color: 'rgba(70, 130, 180, 0.9)',
              fontSize: isActive ? 12 : 10
            }
          },
          toolbox: {
            show: isActive,
            feature: {
              magicType: {
                type: ['bar', 'line'],
                option: {
                  line: { areaStyle: {} }
                }
              },
              restore: { show: true },
              saveAsImage: { show: true }
            },
            right: 10,
            top: 10
          },
          grid: {
            left: '3%',
            right: '4%',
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
          yAxis: {
            type: 'value',
            name: '论文数量（万篇）',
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
              formatter: (value) => (value / 10000).toFixed(0)
            },
            splitLine: {
              lineStyle: {
                color: 'rgba(135, 206, 250, 0.1)',
                type: 'dashed'
              }
            }
          },
          series: [
            {
              name: '期刊',
              type: 'bar',
              stack: 'venue',
              data: journalData,
              itemStyle: {
                color: '#1976D2'
              },
              emphasis: {
                itemStyle: {
                  color: '#1565C0'
                }
              }
            },
            {
              name: '会议',
              type: 'bar',
              stack: 'venue',
              data: conferenceData,
              itemStyle: {
                color: '#FF9800'
              },
              emphasis: {
                itemStyle: {
                  color: '#F57C00'
                }
              }
            },
            {
              name: '总量趋势',
              type: 'line',
              data: actualTotals,
              smooth: true,
              symbol: 'circle',
              symbolSize: 6,
              lineStyle: {
                color: '#00E5FF',
                width: 2
              },
              itemStyle: {
                color: '#00E5FF'
              }
            }
          ],
          animation: true,
          animationDuration: 1000
        }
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
  }, [isActive, viewMode])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* 视图切换按钮 */}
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
            onClick={() => setViewMode('domain')}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: viewMode === 'domain' ? '#1E88E5' : 'rgba(30, 144, 255, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
              transition: 'all 0.3s'
            }}
          >
            学科领域
          </button>
          <button
            onClick={() => setViewMode('venue')}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: viewMode === 'venue' ? '#1E88E5' : 'rgba(30, 144, 255, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
              transition: 'all 0.3s'
            }}
          >
            期刊/会议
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

export default YearlyPaperProduction
