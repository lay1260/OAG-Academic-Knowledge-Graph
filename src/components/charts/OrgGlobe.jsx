import React, { useEffect, useRef, useMemo, useState } from 'react'
import * as echarts from 'echarts'

const hexToRgba = (hex, alpha = 1) => {
  const cleaned = hex.replace('#', '')
  const bigint = parseInt(cleaned.length === 3
    ? cleaned.split('').map((c) => c + c).join('')
    : cleaned, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

const OrgGlobe = ({ data = [], highlightedOrgId, onOrgSelect, isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [viewMode, setViewMode] = useState('paper') // 'paper' 或 'citation'

  const scatterData = useMemo(
    () => {
      const filtered = data.filter((org) => {
        const lat = typeof org.latitude === 'number' ? org.latitude : parseFloat(org.latitude)
        const lon = typeof org.longitude === 'number' ? org.longitude : parseFloat(org.longitude)
        return !isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
      })
      
      return filtered.map((org) => {
        const lat = typeof org.latitude === 'number' ? org.latitude : parseFloat(org.latitude)
        const lon = typeof org.longitude === 'number' ? org.longitude : parseFloat(org.longitude)
        return {
          ...org,
          idKey: org.idKey || org.org_id || org.org_id_or_name,
          value: [lon, lat, org.paper_count_est || 0],
          citationValue: org.citation_sum_est || 0,
          name: org.displayName || org.org_name || org.org_id_or_name,
          fillColor: org.continentColor || '#F18F01',
          strokeColor: org.topDomainColor || '#FFFFFF',
          isHighlighted: (org.idKey || org.org_id || org.org_id_or_name) === highlightedOrgId
        }
      })
    },
    [data, highlightedOrgId]
  )

  useEffect(() => {
    if (!chartRef.current) return

    let retryCount = 0
    const maxRetries = 20 // 最多重试20次（2秒）

    // 使用更可靠的方式等待DOM渲染
    const initChart = () => {
      if (!chartRef.current) {
        if (retryCount < maxRetries) {
          retryCount++
          setTimeout(initChart, 100)
        }
        return
      }

      // 检查DOM尺寸
      const width = chartRef.current.clientWidth
      const height = chartRef.current.clientHeight
      
      if (width === 0 || height === 0) {
        // 如果尺寸为0，延迟重试
        if (retryCount < maxRetries) {
          retryCount++
          setTimeout(initChart, 100)
        } else {
          console.error('OrgGlobe: 达到最大重试次数，DOM尺寸仍为0', { width, height })
        }
        return
      }

      // DOM尺寸有效，继续初始化
      if (!chartInstance.current) {
        try {
          chartInstance.current = echarts.init(chartRef.current, null, {
            width: width,
            height: height
          })
          console.log('OrgGlobe: ECharts初始化成功', { width, height })
        } catch (error) {
          console.error('OrgGlobe: ECharts初始化失败', error)
          return
        }
      }

      if (!chartInstance.current) return
      
      // 立即设置尺寸，确保ECharts能正确初始化
      try {
        chartInstance.current.resize({ width, height })
      } catch (error) {
        console.error('OrgGlobe: ECharts resize失败', error)
        return
      }

      if (scatterData.length === 0) {
        console.warn('OrgGlobe: scatterData为空', { dataLength: data.length, scatterDataLength: scatterData.length })
        chartInstance.current.setOption({
          backgroundColor: 'transparent',
          title: {
            text: `暂无机构数据 (收到${data.length}条数据)`,
            left: 'center',
            top: 'center',
            textStyle: {
              color: 'rgba(70, 130, 180, 0.6)',
              fontSize: 14
            }
          }
        })
        return
      }
      
      // 计算经纬度范围
      const lons = scatterData.map(d => d.value[0]).filter(v => !isNaN(v) && isFinite(v))
      const lats = scatterData.map(d => d.value[1]).filter(v => !isNaN(v) && isFinite(v))
      
      if (lons.length === 0 || lats.length === 0) {
        chartInstance.current.setOption({
          backgroundColor: 'transparent',
          title: {
            text: '暂无有效地理数据',
            left: 'center',
            top: 'center',
            textStyle: {
              color: 'rgba(70, 130, 180, 0.6)',
              fontSize: 14
            }
          }
        })
        return
      }
      
      const minLon = Math.min(...lons)
      const maxLon = Math.max(...lons)
      const minLat = Math.min(...lats)
      const maxLat = Math.max(...lats)
      const centerLon = (minLon + maxLon) / 2
      const centerLat = (minLat + maxLat) / 2
      const spanLon = maxLon - minLon || 10
      const spanLat = maxLat - minLat || 10
      
      console.log('OrgGlobe: 准备渲染地图', { 
        scatterDataLength: scatterData.length, 
        viewMode,
        lonRange: [minLon, maxLon],
        latRange: [minLat, maxLat],
        spanLon,
        spanLat,
        sampleData: scatterData.slice(0, 3).map(d => ({
          name: d.name,
          lon: d.value[0],
          lat: d.value[1],
          paperCount: d.value[2],
          citationValue: d.citationValue
        }))
      })
      
      // 计算所有机构的最大值，用于归一化圆形大小
      const allSizeValues = scatterData.map(org => 
        viewMode === 'paper' ? org.value[2] : org.citationValue
      )
      const maxSizeValue = Math.max(...allSizeValues, 1)

      // 使用简单的散点图，添加地图图片作为背景
      const option = {
        backgroundColor: 'transparent', // 让容器背景显示
        // 使用graphic组件加载地图图片作为背景
        graphic: [
          {
            type: 'image',
            id: 'map-background',
            left: '8%',
            top: '15%',
            right: '8%',
            bottom: '15%',
            z: 0,
            style: {
              image: '/images/world-map-northern-hemisphere.png', // 地图图片路径
              width: '100%',
              height: '100%'
            },
            // 如果图片不存在，使用渐变背景作为fallback
            invisible: false
          }
        ],
        title: {
          text: viewMode === 'paper' ? '机构分布图（按论文数）' : '机构分布图（按被引数）',
          left: 'center',
          top: 10,
          textStyle: {
            color: 'rgba(70, 130, 180, 0.9)',
            fontSize: isActive ? 14 : 12
          }
        },
        tooltip: {
          trigger: 'item',
          formatter: (params) => {
            const org = scatterData[params.dataIndex]
            if (org) {
              return `${org.name}<br/>论文数: ${((org.value[2] || 0) / 10000).toFixed(1)}万<br/>被引数: ${((org.citationValue || 0) / 10000).toFixed(1)}万`
            }
            return ''
          }
        },
        grid: {
          left: '8%',
          right: '8%',
          top: '15%',
          bottom: '15%',
          containLabel: false
        },
        xAxis: {
          type: 'value',
          name: '经度',
          min: minLon - spanLon * 0.1,
          max: maxLon + spanLon * 0.1,
          axisLine: {
            show: true,
            lineStyle: {
              color: 'rgba(70, 130, 180, 0.3)',
              width: 1
            }
          },
          axisLabel: {
            show: true,
            color: 'rgba(70, 130, 180, 0.6)',
            fontSize: 10,
            formatter: (value) => value.toFixed(1) + '°'
          },
          splitLine: {
            show: true,
            lineStyle: {
              color: 'rgba(70, 130, 180, 0.2)',
              type: 'dashed',
              width: 1
            }
          }
        },
        yAxis: {
          type: 'value',
          name: '纬度',
          min: minLat - spanLat * 0.15, // 增加边距，确保散点可见
          max: maxLat + spanLat * 0.15,
          scale: false, // 禁用自动缩放，使用精确范围
          axisLine: {
            show: true,
            lineStyle: {
              color: 'rgba(70, 130, 180, 0.3)',
              width: 1
            }
          },
          axisLabel: {
            show: true,
            color: 'rgba(70, 130, 180, 0.6)',
            fontSize: 10,
            formatter: (value) => value.toFixed(1) + '°'
          },
          splitLine: {
            show: true,
            lineStyle: {
              color: 'rgba(70, 130, 180, 0.2)',
              type: 'dashed',
              width: 1
            }
          }
        },
        series: [
          {
            name: '机构分布',
            type: 'scatter',
            z: 10, // 确保散点图在背景之上
            data: scatterData.map((org, idx) => {
              const sizeValue = viewMode === 'paper' 
                ? org.value[2] 
                : org.citationValue
              // 归一化大小：根据最大值将sizeValue映射到8-60的范围
              const normalizedSize = sizeValue > 0 && maxSizeValue > 0
                ? (sizeValue / maxSizeValue) * 52 + 8  // 52 = 60 - 8
                : 8
              return {
                value: [org.value[0], org.value[1], sizeValue],
                name: org.name,
                paperCount: org.value[2],
                citationCount: org.citationValue,
                idKey: org.idKey,
                itemStyle: {
                  color: org.isHighlighted 
                    ? hexToRgba(org.fillColor, 1)
                    : hexToRgba(org.fillColor, 0.9), // 提高不透明度，确保可见
                  borderColor: org.strokeColor || '#FFFFFF',
                  borderWidth: org.isHighlighted ? 3 : 2 // 增加边框宽度，提高可见性
                },
                symbolSize: Math.max(12, Math.min(60, normalizedSize)), // 最小尺寸从8改为12，确保可见
                emphasis: {
                  itemStyle: {
                    color: hexToRgba(org.fillColor, 1),
                    borderColor: org.strokeColor,
                    borderWidth: 3
                  },
                  scale: true
                }
              }
            }),
            label: {
              show: false
            },
            symbol: 'circle'
          }
        ]
      }

      try {
        chartInstance.current.setOption(option, true) // 使用notMerge=true确保完全替换
        console.log('OrgGlobe: setOption成功', { 
          backgroundColor: option.backgroundColor,
          seriesCount: option.series.length,
          dataCount: option.series[0]?.data?.length || 0,
          xAxisRange: [option.xAxis.min, option.xAxis.max],
          yAxisRange: [option.yAxis.min, option.yAxis.max],
          firstDataPoint: option.series[0]?.data?.[0],
          firstDataPointValue: option.series[0]?.data?.[0]?.value,
          graphicCount: option.graphic?.length || 0,
          hasGrid: !!option.grid
        })
        
        // 强制刷新图表
        chartInstance.current.resize()
      } catch (error) {
        console.error('OrgGlobe: setOption失败', error)
        return
      }

      // 处理点击事件
      chartInstance.current.off('click')
      chartInstance.current.on('click', (params) => {
        if (params.seriesType === 'scatter' && onOrgSelect && params.data) {
          const org = scatterData.find(o => o.idKey === params.data.idKey)
          if (org) {
            onOrgSelect(org.idKey)
          }
        }
      })
    }

    // 延迟初始化，确保DOM已完全渲染
    // 使用requestAnimationFrame确保在下一帧渲染后再初始化
    let rafId = null
    const initWithRAF = () => {
      rafId = requestAnimationFrame(() => {
        setTimeout(initChart, 100)
      })
    }
    initWithRAF()

    const handleResize = () => {
      if (chartInstance.current && chartRef.current) {
        const width = chartRef.current.clientWidth
        const height = chartRef.current.clientHeight
        if (width > 0 && height > 0) {
          chartInstance.current.resize()
        }
      }
    }

    window.addEventListener('resize', handleResize)
    
    // 使用ResizeObserver监听容器尺寸变化
    let resizeObserver = null
    if (chartRef.current && window.ResizeObserver) {
      resizeObserver = new ResizeObserver(() => {
        handleResize()
      })
      resizeObserver.observe(chartRef.current)
    }

    return () => {
      if (rafId) {
        cancelAnimationFrame(rafId)
      }
      window.removeEventListener('resize', handleResize)
      if (resizeObserver && chartRef.current) {
        resizeObserver.unobserve(chartRef.current)
      }
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [scatterData, highlightedOrgId, onOrgSelect, isActive, viewMode])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      {/* 视图切换按钮 - 放在地图的右上角 */}
      {isActive && (
        <div style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 10,
          display: 'flex',
          gap: '8px',
          flexDirection: 'column'
        }}>
          <button
            onClick={() => setViewMode('paper')}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: viewMode === 'paper' ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
              whiteSpace: 'nowrap'
            }}
          >
            论文数
          </button>
          <button
            onClick={() => setViewMode('citation')}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: '4px',
              background: viewMode === 'citation' ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
              whiteSpace: 'nowrap'
            }}
          >
            被引数
          </button>
        </div>
      )}
      <div
        ref={chartRef}
        style={{
          width: '100%',
          height: isActive ? '500px' : '200px',
          minHeight: isActive ? '500px' : '200px',
          flex: '1 1 auto',
          transition: 'height 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
          background: 'linear-gradient(135deg, rgba(6, 18, 35, 0.95) 0%, rgba(10, 30, 60, 0.95) 50%, rgba(6, 18, 35, 0.95) 100%)',
          borderRadius: '8px',
          display: 'block',
          position: 'relative',
          overflow: 'hidden'
        }}
      />
    </div>
  )
}

export default OrgGlobe

