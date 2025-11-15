import React, { useRef, useEffect, useState, useCallback } from 'react';
import { MindMapNode } from '../types';
import { GitCommit, GitBranch, GitPullRequest, Layers, ChevronsRight } from 'lucide-react';

interface MindMapProps {
  data: MindMapNode;
}

interface TooltipData {
    name: string;
    type: 'Root' | 'Module' | 'Component';
    depth: number;
    childCount: number;
}

const Tooltip: React.FC<{ data: TooltipData; position: { x: number; y: number } }> = ({ data, position }) => {
    if (!data.name) return null;

    const typeIcons = {
        Root: <GitCommit size={16} className="text-indigo-400" />,
        Module: <GitBranch size={16} className="text-teal-400" />,
        Component: <GitPullRequest size={16} className="text-amber-400" />,
    };

    return (
        <div
            style={{
                position: 'absolute',
                left: `${position.x}px`,
                top: `${position.y}px`,
                transform: 'translate(15px, -15px)',
                pointerEvents: 'none',
                zIndex: 100,
            }}
            className="bg-gray-900/80 backdrop-blur-sm text-white text-sm px-4 py-3 rounded-lg shadow-2xl border border-indigo-500/50 w-64"
        >
            <h4 className="font-bold text-indigo-300 border-b border-gray-600 pb-2 mb-2 truncate">{data.name}</h4>
            <div className="space-y-2 text-gray-300">
                <div className="flex items-center gap-2">
                    {typeIcons[data.type]}
                    <span>Type: <strong>{data.type}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                    <Layers size={16} />
                    <span>Depth: <strong>{data.depth}</strong></span>
                </div>
                {data.type !== 'Component' && (
                     <div className="flex items-center gap-2">
                        <ChevronsRight size={16} />
                        <span>Children: <strong>{data.childCount}</strong></span>
                    </div>
                )}
            </div>
        </div>
    );
};


const MindMap: React.FC<MindMapProps> = ({ data }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{
    visible: boolean;
    data: TooltipData | null;
    position: { x: number; y: number };
  }>({ visible: false, data: null, position: { x: 0, y: 0 } });

  const drawChart = useCallback(() => {
    if (!data || !svgRef.current || !containerRef.current) return;
    
    const d3 = (window as any).d3;
    if (!d3) {
        console.error("D3.js is not loaded");
        return;
    }

    const nodeWidth = 180;
    const nodeHeight = 50;
    let i = 0;
    const duration = 750;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove(); 

    // Define the dot pattern for the background
    const defs = svg.append('defs');
    const pattern = defs.append('pattern')
        .attr('id', 'dot-pattern')
        .attr('width', 20)
        .attr('height', 20)
        .attr('patternUnits', 'userSpaceOnUse');
    
    pattern.append('circle')
        .attr('cx', 1)
        .attr('cy', 1)
        .attr('r', 1)
        .attr('fill', 'rgba(255, 255, 255, 0.1)');

    const { width, height } = containerRef.current.getBoundingClientRect();
    const g = svg.append("g");

    // Add a rect for the background pattern. Make it large to cover the viewport on pan.
    g.append('rect')
      .attr('width', 100000)
      .attr('height', 100000)
      .attr('x', -50000)
      .attr('y', -50000)
      .attr('fill', 'url(#dot-pattern)');
    
    const treeLayout = d3.tree().nodeSize([nodeHeight + 60, nodeWidth + 120]);
    const root = d3.hierarchy(data, d => d.children);
    
    root.x0 = height / 2;
    root.y0 = 0;
    
    root.descendants().forEach(d => {
        d.id = i++;
        if (d.depth > 1) { // Collapse after the second level by default
            d._children = d.children;
            d.children = null;
        }
    });

    const update = (source: any) => {
        const treeData = treeLayout(root);
        const nodes = treeData.descendants();
        const links = treeData.descendants().slice(1);

        nodes.forEach(d => { d.y = d.depth * 280 });

        const node = g.selectAll("g.node")
            .data(nodes, d => d.id);

        const nodeEnter = node.enter().append("g")
            .attr("class", "node")
            .attr("transform", () => `translate(${source.y0},${source.x0})`)
            .on("click", click)
            .style('cursor', d => d._children || d.children ? 'pointer' : 'default');
        
        nodeEnter.on('mouseover', function(event, d) {
            d3.select(this).select('.node-box').classed('is-hovered', true);
            const tooltipData: TooltipData = {
                name: d.data.name,
                type: d.depth === 0 ? 'Root' : (d.children || d._children ? 'Module' : 'Component'),
                depth: d.depth,
                childCount: d.children?.length || d._children?.length || 0,
            };
            setTooltip({ visible: true, data: tooltipData, position: {x:0,y:0} });
        })
        .on('mousemove', function(event) {
            const [x, y] = d3.pointer(event, containerRef.current);
            setTooltip(prev => ({ ...prev, position: { x, y } }));
        })
        .on('mouseout', function() {
            d3.select(this).select('.node-box').classed('is-hovered', false);
            setTooltip({ visible: false, data: null, position: {x:0,y:0} });
        });
            
        const fo = nodeEnter.append('foreignObject')
            .attr('width', nodeWidth)
            .attr('height', nodeHeight)
            .attr('x', -nodeWidth / 2)
            .attr('y', -nodeHeight / 2)
            .style('overflow', 'visible');

        fo.append('xhtml:div')
            .attr('class', d => `node-box h-full flex items-center justify-center p-3 rounded-xl shadow-lg border-2 overflow-hidden ${
                d.depth === 0 ? 'bg-indigo-600 border-indigo-400' : (d.children || d._children ? 'bg-gray-700 border-gray-600' : 'bg-gray-800 border-gray-600')
            }`)
            .append('xhtml:span')
                .attr('class', 'block w-full text-white text-center text-sm font-medium truncate')
                .style('pointer-events', 'none')
                .text(d => d.data.name);

        nodeEnter.append("circle")
            .attr("r", 6)
            .attr('cy', nodeHeight / 2)
            .style("fill", d => d._children ? "#a7a7a7" : "#fff")
            .style('stroke', '#374151')
            .style('stroke-width', 2)
            .attr('opacity', d => d.children || d._children ? 1 : 0);

        const nodeUpdate = nodeEnter.merge(node);

        nodeUpdate.transition()
            .duration(duration)
            .attr("transform", d => `translate(${d.y},${d.x})`);
        
        nodeUpdate.select("circle")
            .transition().duration(duration)
            .style("fill", d => d._children ? "#a7a7a7" : "#fff")
            .attr('opacity', d => d.children || d._children ? 1 : 0);

        const nodeExit = node.exit().transition()
            .duration(duration)
            .attr("transform", () => `translate(${source.y},${source.x})`)
            .remove();

        nodeExit.select("circle").attr("r", 1e-6);

        const link = g.selectAll("path.link")
            .data(links, d => d.id);
        
        const linkEnter = link.enter().insert("path", "g")
            .attr("class", "link")
            .attr("fill", "none")
            .attr("stroke", "#4A5568")
            .attr("stroke-opacity", 0.8)
            .attr("stroke-width", 2)
            .attr("d", () => {
                const o = {x: source.x0, y: source.y0};
                return diagonal(o,o);
            });

        const linkUpdate = linkEnter.merge(link);

        linkUpdate.transition()
            .duration(duration)
            .attr("d", d => diagonal(d, d.parent));

        link.exit().transition()
            .duration(duration)
            .attr("d", () => {
                const o = {x: source.x, y: source.y};
                return diagonal(o,o);
            })
            .remove();
        
        nodes.forEach(d => {
            d.x0 = d.x;
            d.y0 = d.y;
        });
    }

    const click = (event, d) => {
        if (d.children) {
            d._children = d.children;
            d.children = null;
        } else {
            d.children = d._children;
            d._children = null;
        }
        update(d);
    }
    
    const diagonal = (s, d) => {
        return `M ${s.y},${s.x}
                C ${(s.y + d.y) / 2},${s.x}
                  ${(s.y + d.y) / 2},${d.x}
                  ${d.y},${d.x}`;
    };

    update(root);

    const zoom = d3.zoom().scaleExtent([0.1, 2]).on('zoom', (event) => g.attr('transform', event.transform));
    svg.call(zoom);
    const initialTranslateX = 150;
    const initialTranslateY = height/2;
    svg.call(zoom.transform, d3.zoomIdentity.translate(initialTranslateX, initialTranslateY).scale(0.8));
  }, [data]);

  useEffect(() => {
    drawChart();
    
    const handleResize = () => drawChart();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawChart]);

  return (
    <div ref={containerRef} className="relative w-full h-full">
      <svg ref={svgRef} className="w-full h-full"></svg>
      {tooltip.visible && tooltip.data && <Tooltip data={tooltip.data} position={tooltip.position} />}
    </div>
  );
};

export default MindMap;