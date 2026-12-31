const db = require('./db_connect');
const { decodePhoto } = require('../lib/photo');
const { validateContent, validateId, error } = require('../lib/security');
function createModel(query = db.query) {
  async function getAllPosts(page = 1, search = '') {
    if (!Number.isInteger(page) || page < 1 || page > 1000) throw error(400, 'Invalid page.');
    const size = 20;
    const offset = (page - 1) * size;
    const filter = '%' + search + '%';
    return query('SELECT p.PostId, p.Content, p.UserId, p.CreatedAt, (p.ImageData IS NOT NULL) AS HasImage, p.ImageAlt, u.Username, u.FirstName, u.LastName FROM Post p JOIN User u ON u.UserId = p.UserId WHERE (? = \'\' OR p.Content LIKE ? OR u.Username LIKE ?) ORDER BY p.CreatedAt DESC, p.PostId DESC LIMIT 21 OFFSET ' + offset, [search,filter,filter]);
  }
  async function getPhoto(id) {
    const rows = await query('SELECT ImageData FROM Post WHERE PostId = ? AND ImageData IS NOT NULL', [validateId(id)]);
    if (!rows.length) throw error(404, 'Photo not found.');
    return rows[0].ImageData;
  }
  async function addPost(userId, content, image, imageAlt) {
    const validContent = validateContent(content);
    const photo = await decodePhoto(image, imageAlt);
    const result = await query('INSERT INTO Post (Content, UserId, ImageData, ImageAlt) VALUES (?, ?, ?, ?)', [validContent, userId, photo.data, photo.alt]);
    return { PostId: result.insertId };
  }
  async function editPost(userId, id, content, image, imageAlt) {
    const validContent = validateContent(content);
    const validId = validateId(id);
    let result;
    if (image === undefined) {
      result = await query('UPDATE Post SET Content = ? WHERE PostId = ? AND UserId = ?', [validContent,validId,userId]);
    } else {
      const photo = await decodePhoto(image,imageAlt);
      result = await query('UPDATE Post SET Content = ?, ImageData = ?, ImageAlt = ? WHERE PostId = ? AND UserId = ?', [validContent,photo.data,photo.alt,validId,userId]);
    }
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
  return { getAllPosts, getPhoto, addPost, editPost, deletePost };
}
module.exports = { ...createModel(), createModel };
