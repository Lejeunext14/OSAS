import React from "react";
import { Card, Button, Label, TextInput, Textarea } from "flowbite-react";
import { Phone, MapPin, Send, MessageCircle, Clock, ExternalLink } from "lucide-react";

const Contact: React.FC = () => {
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        alert("Your message has been sent to the OMSC Sync support team. We will respond within 24 hours.");
    };

    return (
        <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
            {/* Header */}
            <div className="text-left space-y-2">
                <h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Get in Touch</h1>
                <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Institutional support and inquiries</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
                {/* Contact Form */}
                <Card className="xl:col-span-2 border-none shadow-sm p-10 bg-white dark:bg-gray-900 rounded-[2.5rem]">
                    <form onSubmit={handleSubmit} className="space-y-8 text-left">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Full Name</Label>
                                <TextInput placeholder="e.g. Alex Burdell" required className="[&>div>input]:rounded-2xl" />
                            </div>
                            <div className="space-y-3">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Institutional Email</Label>
                                <TextInput type="email" placeholder="student@omsc.edu.ph" required className="[&>div>input]:rounded-2xl" />
                            </div>
                        </div>
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Subject</Label>
                            <TextInput placeholder="How can we help?" required className="[&>div>input]:rounded-2xl" />
                        </div>
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-1">Message</Label>
                            <Textarea 
                                placeholder="Describe your inquiry or technical issue..." 
                                required 
                                rows={6} 
                                className="rounded-4xl border-gray-100 bg-gray-50/50 p-6 text-sm font-bold dark:bg-gray-800/50 dark:border-gray-700"
                            />
                        </div>
                        <Button 
                            type="submit" 
                            className="w-full bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest h-14 shadow-lg shadow-primary-900/20 transition-all hover:scale-[1.01]"
                        >
                            <Send size={18} className="mr-2" /> Send Message
                        </Button>
                    </form>
                </Card>

                {/* Sidebar Info */}
                <div className="space-y-8">
                    <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 text-left rounded-[2.5rem]">
                        <h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-8">Campus Offices</h3>
                        <div className="space-y-8">
                            <div className="flex gap-5">
                                <div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 h-fit">
                                    <MapPin size={24} />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Main Campus</p>
                                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">San Jose, Occ. Mindoro</p>
                                </div>
                            </div>
                            <div className="flex gap-5">
                                <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 h-fit">
                                    <Phone size={24} />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Support Line</p>
                                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">+63 123 456 7890</p>
                                </div>
                            </div>
                            <div className="flex gap-5">
                                <div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 h-fit">
                                    <Clock size={24} />
                                </div>
                                <div>
                                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Working Hours</p>
                                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Mon - Fri: 8AM - 5PM</p>
                                </div>
                            </div>
                        </div>
                    </Card>

                    <Card className="border-none shadow-sm p-8 bg-primary-900 text-white text-left overflow-hidden relative rounded-[2.5rem]">
                        <div className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
                        <div className="relative z-10 space-y-6">
                            <MessageCircle size={40} className="text-primary-400" />
                            <h3 className="text-xl font-black uppercase tracking-tight leading-tight">Live Support</h3>
                            <p className="text-xs font-bold text-primary-200 uppercase tracking-widest leading-relaxed opacity-80">
                                Need immediate assistance with your clearance or requirements? Join our digital help desk.
                            </p>
                            <Button color="light" className="w-full rounded-xl font-black uppercase text-[10px] tracking-widest border-none">
                                Open Messenger <ExternalLink size={14} className="ml-2" />
                            </Button>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default Contact;
