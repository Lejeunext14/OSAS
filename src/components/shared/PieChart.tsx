import React from "react";

interface PieChartData {
	label: string;
	value: number;
	color: string;
}

interface PieChartProps {
	data: PieChartData[];
	size?: number;
}

const PieChart: React.FC<PieChartProps> = ({ data, size = 200 }) => {
	const total = data.reduce((acc, curr) => acc + curr.value, 0);
	let cumulativePercent = 0;

	function getCoordinatesForPercent(percent: number) {
		const x = Math.cos(2 * Math.PI * percent);
		const y = Math.sin(2 * Math.PI * percent);
		return [x, y];
	}

	return (
		<div className="flex flex-col items-center gap-8 lg:flex-row lg:justify-center">
			<div className="relative">
				<svg
					viewBox="-1 -1 2 2"
					style={{ transform: "rotate(-90deg)", width: size, height: size }}
					className="drop-shadow-xl"
				>
					{data.map((slice, index) => {
						const [startX, startY] = getCoordinatesForPercent(cumulativePercent);
						// eslint-disable-next-line react-hooks/immutability
						cumulativePercent += slice.value / total;
						const [endX, endY] = getCoordinatesForPercent(cumulativePercent);
						const largeArcFlag = slice.value / total > 0.5 ? 1 : 0;

						const pathData = [
							`M ${startX} ${startY}`,
							`A 1 1 0 ${largeArcFlag} 1 ${endX} ${endY}`,
							`L 0 0`,
						].join(" ");

						return (
							<path
								key={index}
								d={pathData}
								fill={slice.color}
								className="transition-all duration-500 hover:opacity-80 cursor-pointer"
							/>
						);
					})}
				</svg>
				{/* Inner circle for donut style */}
				<div className="absolute inset-0 flex items-center justify-center pointer-events-none">
					<div className="w-3/5 h-3/5 rounded-full bg-white dark:bg-gray-900 shadow-inner" />
				</div>
			</div>

			<div className="space-y-4">
				{data.map((slice, index) => (
					<div key={index} className="flex items-center gap-4">
						<div className="h-3 w-3 rounded-full shadow-sm" style={{ backgroundColor: slice.color }} />
						<div className="flex flex-col">
							<span className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
								{slice.label}
							</span>
							<span className="text-sm font-black text-gray-900 dark:text-gray-100">
								{((slice.value / total) * 100).toFixed(1)}%
							</span>
						</div>
					</div>
				))}
			</div>
		</div>
	);
};

export default PieChart;
