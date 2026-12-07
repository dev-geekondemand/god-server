const Blog = require('../models/blogModel');

const publishScheduledBlogs = async () => {
  const now = new Date();

  const due = await Blog.find({
    isPublished: false,
    scheduledAt: { $ne: null, $lte: now },
  }).select('_id scheduledAt');

  for (const blog of due) {
    try {
      // Conditional update so a manual publish in the meantime isn't overwritten
      await Blog.updateOne(
        { _id: blog._id, isPublished: false },
        { $set: { isPublished: true, publishedAt: blog.scheduledAt } }
      );
    } catch (err) {
      console.error(`[publishScheduledBlogs] Failed to publish blog ${blog._id}:`, err.message);
    }
  }

  if (due.length) {
    console.log(`[publishScheduledBlogs] Published ${due.length} blog(s) at ${now.toISOString()}`);
  }
};

module.exports = publishScheduledBlogs;
