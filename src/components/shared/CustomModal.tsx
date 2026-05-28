import React from "react";
import { X } from "lucide-react";

interface CustomModalProps {
	title?: string;
	subtitle?: string;
	show: boolean;
	onClose: () => void;
	children: React.ReactNode;
	icon?: React.ElementType;
	iconColor?: string;
	maxWidth?: string;
}

const CustomModal: React.FC<CustomModalProps> = ({ 
    title, 
    show, 
    onClose, 
    children, 
    icon: Icon, 
    iconColor = "text-primary-900",
    subtitle,
    maxWidth = "max-w-xl"
}) => {
	if (!show) return null;
	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-300 text-left">
			<div className={`bg-white dark:bg-gray-900 rounded-[2rem] shadow-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-8 duration-300 border border-white/20 dark:border-gray-800`}>
				{/* Fixed Header */}
				{(title || Icon) && (
					<div className="flex items-center justify-between p-10 border-b border-gray-50 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30 shrink-0">
						<div className="flex items-center gap-6">
							{Icon && (
								<div className={`p-4 rounded-2xl bg-white dark:bg-gray-800 shadow-sm border border-gray-100 dark:border-gray-700 ${iconColor}`}>
									<Icon size={28} />
								</div>
							)}
							<div>
								{title && <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight leading-none">{title}</h3>}
								{subtitle && <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mt-2 leading-none">{subtitle}</p>}
							</div>
						</div>
						<button onClick={onClose} className="p-3 rounded-2xl hover:bg-white dark:hover:bg-gray-700 hover:shadow-sm border border-transparent hover:border-gray-100 dark:hover:border-gray-600 transition-all text-gray-400 hover:text-gray-900 dark:hover:text-gray-100">
							<X size={20} />
						</button>
					</div>
				)}
				{!title && !Icon && (
					<button 
						onClick={onClose} 
						className="absolute top-8 right-8 z-10 p-3 rounded-2xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-all text-gray-400"
					>
						<X size={20} />
					</button>
				)}
				{/* Scrollable Body */}
				<div className={`${(title || Icon) ? 'p-10' : ''} overflow-y-auto h-full flex flex-col`}>
					{children}
				</div>
			</div>
		</div>
	);
};

export default CustomModal;
