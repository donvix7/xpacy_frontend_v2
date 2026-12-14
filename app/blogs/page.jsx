import AppHeader from '../_components/AppHeader';
import BlogCard from '../_components/BlogCard';
import Footer from '../_components/Footer';
import { getBlogs } from '../_lib/data-services';

const page = async () => {
    const blogs = await getBlogs();
    const blogList = Array.isArray(blogs) ? blogs : [];

  return (
    <div className='min-h-screen bg-canvas text-slate-900 dark:text-white'>
        <AppHeader />
      <div className='max-w-7xl mx-auto mt-20 px-4'>
          <p className='pb-3 text-2xl font-bold text-slate-900 dark:text-white border-b border-line'>Featured Blogs</p>
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 p-10 max-w-7xl mx-auto '>
            {blogList.filter((blog) => blog.is_featured === true).map((blog) => (
                <BlogCard key={blog.id} blog={blog} />
            ))}

        </div>
      </div>
      <div className='max-w-7xl mx-auto px-4'>
        <p className='pb-3 text-2xl font-bold text-slate-900 dark:text-white border-b border-line'>All Blogs</p>
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 p-10 max-w-7xl mx-auto '>
            {blogList.map((blog) => (
                <BlogCard key={blog.id} blog={blog} />
            ))}


        </div>
      </div>

        <Footer />
        
    </div>
  )
}

export default page