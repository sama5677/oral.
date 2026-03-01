import Comment from '../../../DB/models/comment.model.js';
import Post from '../../../DB/models/post.model.js';

export const addCommentService = async (req, res) => {
  const { postId, body } = req.body;
  const userId = req.authUser._id;

  const post = await Post.findById(postId);
  if (!post) return res.status(404).json({ message: 'Post not found' });

  const comment = await Comment.create({ postId, body, userId });
  return res.status(201).json({ message: 'Comment added', comment });
};

export const deleteCommentService = async (req, res) => {
  const { id } = req.params;
  await Comment.findByIdAndDelete(id);
  return res.status(200).json({ message: 'Comment deleted' });
};
