import { getBlog } from "@/app/_lib/data-services";
import BlogForm from "@/app/_components/blogs/BlogForm";
import AppHeader from "@/app/_components/AppHeader";
import Footer from "@/app/_components/Footer";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export default async function Page({ params }) {
    const { id } = await params;
    const blog = await getBlog(id);

    if (!blog) {
        return (
            <div className="min-h-screen flex flex-col bg-canvas text-slate-900 dark:text-white">
                <AppHeader />
                <main className="grow flex flex-col items-center justify-center p-2 text-center">
                    <div className="w-20 h-20 bg-soft rounded-full flex items-center justify-center mb-6 text-slate-500 dark:text-slate-300">
                        <ChevronLeft size={40} />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-white mb-2 font-mono uppercase tracking-tighter italic">Blog Post Not Found</p>
                    <p className="text-slate-600 dark:text-slate-300 mb-8 max-w-sm">The post you&apos;re trying to edit might have been removed or the ID is incorrect.</p>
                    <Link 
                        href="/dashboard/admin/blogs"
                        className="px-8 py-3 bg-primary dark:bg-side-active text-white font-bold rounded-xl hover:shadow-lg transition-all"
                    >
                        Back to Management
                    </Link>
                </main>
                <Footer />
            </div>
        );
    }

    return (
        <div className="min-h-screen flex flex-col bg-canvas text-slate-900 dark:text-white">
            
            <main className="grow py-12 px-6">
                <div className="max-w-4xl mx-auto mb-10 flex items-center justify-between">
                    <Link 
                        href="/dashboard/admin/blogs"
                        className="flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-white transition-colors font-mono font-bold uppercase text-xs"
                    >
                        <ChevronLeft size={16} />
                        Back to List
                    </Link>
                    <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 font-mono italic">
                        Editing ID: {id}
                    </div>
                </div>

                <BlogForm initialData={blog} isEditMode={true} />
            </main>

            <Footer />
        </div>
    );
}
