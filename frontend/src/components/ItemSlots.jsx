import './ItemSlots.css';
import { useRef } from "react";

/**
 * 아이템 슬롯을 표시하는 순수 UI 컴포넌트입니다.
 * @param {{
 *   items: (import('../data/Item').default|null)[],
 *   onSlotClick: (index: number, event: MouseEvent) => void,
 *   onSlotRightClick: (index: number, event: MouseEvent) => void,
 *   isItemHeld: boolean,
 *   columnCount: number,
 *   cellSize: number,
 *   className: string,
 * }} props
 */
export default function ItemSlots({
    items = [],
    onSlotClick = () => { },
    onSlotRightClick = () => { },
    isItemHeld = false,
    columnCount = 10,
    cellSize = 100,
    className = ""
}) {
    const tooltipRef = useRef(null);
    const rowCount = Math.ceil(items.length / columnCount);
    const padding = 8;

    const handleTooltipShow = (e, item) => {
        if (isItemHeld || !item?.id) return;
        const tooltip = tooltipRef.current;
        if (!tooltip) return;
        tooltip.style.left = e.clientX + 10 + 'px';
        tooltip.style.top = e.clientY + 10 + 'px';
        tooltip.innerHTML = `<div class="tooltip-title">${item.title}</div><div class="tooltip-desc">${item.description}</div>`;
        tooltip.style.display = 'block';
    };

    const handleTooltipHide = () => {
        const tooltip = tooltipRef.current;
        if (!tooltip) return;
        tooltip.style.display = 'none';
    };

    const handleSlotClick = (idx, e) => {
        handleTooltipHide();
        onSlotClick(idx, e);
    };

    const handleSlotRightClick = (idx, e) => {
        e.preventDefault(); // Prevent browser context menu
        handleTooltipHide();
        onSlotRightClick(idx, e);
    };

    return (
        <div
            className={`ItemSlots ${className}`}
            style={{
                display: 'grid',
                gap: `0px`,
                padding: `${padding}px`,
                gridTemplateColumns: `repeat(${columnCount}, ${cellSize - padding * 2}px)`,
                gridTemplateRows: `repeat(${rowCount}, ${cellSize - padding * 2}px)`,
            }}
            onMouseLeave={handleTooltipHide}
        >
            {items.map((item, idx) => (
                <div
                    key={idx}
                    className={"ItemSlots-cell"}
                    onClick={(e) => handleSlotClick(idx, e)}
                    onContextMenu={(e) => handleSlotRightClick(idx, e)} // Added right-click handler
                    onMouseMove={(e) => handleTooltipShow(e, item)}
                    onMouseLeave={handleTooltipHide}
                >
                    {item?.img && <img src={item.img} alt={item.title} />}
                    {item?.count > 1 && <div className="item-count">{item.count}</div>}
                </div>
            ))}
            <div ref={tooltipRef} className="tooltip"></div>
        </div>
    );
}
