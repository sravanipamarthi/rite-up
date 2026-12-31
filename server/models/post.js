const db = require('./db_connect');
const { validateContent, validateId, error } = require('../lib/security');
function createModel(query = db.query) {
  async function getAllPosts(page = 1, search = '') {
    if (!Number.isInteger(page) || page < 1 || page > 1000) throw error(400, 'Invalid page.');
    const size = 20;
    const offset = (page - 1) * size;
    const filter = '%' + search + '%';
    return query('SELECT p.PostId, p.Content, p.UserId, p.CreatedAt, u.Username, u.FirstName, u.LastName FROM Post p JOIN User u ON u.UserId = p.UserId WHERE (? = \'\' OR p.Content LIKE ? OR u.Username LIKE ?) ORDER BY p.CreatedAt DESC, p.PostId DESC LIMIT 21 OFFSET ' + offset, [search,filter,filter]);
  }
  async function addPost(userId, content) {
    const result = await query('INSERT INTO Post (Content, UserId) VALUES (?, ?)', [validateContent(content), userId]);
    return { PostId: result.insertId };
  }
  async function editPost(userId, id, content) {
    const result = await query('UPDATE Post SET Content = ? WHERE PostId = ? AND UserId = ?', [validateContent(content),validateId(id),userId]);
    if (!result.affectedRows) throw error(404, 'Post not found.');
  }
  async function deletePost(userId, id) {
    // Existing schema has a foreign key from Likes to Post. Delete in one transaction.
    const connection = await db.getPool().getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute('SELECT PostId FROM Post WHERE PostId = ? AND UserId = ? FOR UPDATE', [validateId(id), userId]);
      if (!rows.length) throw error(404, 'Post not found.');
      await connection.execute('DELETE FROM Likes WHERE PostId = ?', [id]);
      await connection.execute('DELETE FROM Post WHERE PostId = ? AND UserId = ?', [id,userId]);
      await connection.commit();
    } catch (e) { await connection.rollback(); throw e; }
    finally { connection.release(); }
  }
  return { getAllPosts, addPost, editPost, deletePost };
}
module.exports = { ...createModel(), createModel };
