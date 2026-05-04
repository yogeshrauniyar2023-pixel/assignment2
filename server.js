/* ============================================================
 * Cit-E Cycling - Express + MySQL backend
 * Final year Full Stack Development project
 *
 * Run:
 *   1. npm install
 *   2. mysql -u root -p < database.sql
 *   3. cp .env.example .env  (edit DB credentials)
 *   4. npm start  ->  http://localhost:3000
 * ============================================================ */

require('dotenv').config();
const express      = require('express');
const session      = require('express-session');
const bodyParser   = require('body-parser');
const path         = require('path');
const mysql        = require('mysql2/promise');
const bcrypt       = require('bcryptjs');

const app  = express();
const PORT = process.env.PORT || 3000;

// ---------- View engine + static files ----------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// ---------- Session ----------
app.use(session({
    secret: process.env.SESSION_SECRET || 'cite-cycling-dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 } // 1 hour
}));

// ---------- MySQL connection pool ----------
const db = mysql.createPool({
    host:     process.env.DB_HOST     || 'localhost',
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME     || 'cite_cycling',
    waitForConnections: true,
    connectionLimit: 10
});

/* On boot, make sure the admin password hash actually matches "password123".
 * This protects against the SQL seed hash being copy-pasted incorrectly. */
(async () => {
    try {
        const [rows] = await db.query('SELECT user_id, password FROM user WHERE username = ?', ['admin']);
        const goodHash = await bcrypt.hash('password123', 10);
        if (rows.length === 0) {
            await db.query('INSERT INTO user (username, password, role) VALUES (?, ?, ?)', ['admin', goodHash, 'admin']);
            console.log('Seeded default admin user.');
        } else {
            const ok = await bcrypt.compare('password123', rows[0].password);
            if (!ok) {
                await db.query('UPDATE user SET password = ? WHERE user_id = ?', [goodHash, rows[0].user_id]);
                console.log('Reset admin password hash to default (password123).');
            }
        }
    } catch (err) {
        console.error('DB init warning:', err.message);
    }
})();

// ---------- Helpers ----------
function requireLogin(req, res, next) {
    if (req.session && req.session.user) return next();
    return res.redirect('/login?msg=Please+log+in+first');
}

function isValidEmail(email) {
    // Simple but effective email check
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

// ============================================================
// PUBLIC ROUTES
// ============================================================

app.get('/', (req, res) => {
    res.render('index', { user: req.session.user });
});

// ----- Register interest -----
app.get('/register', (req, res) => {
    res.render('register', { user: req.session.user, errors: [], values: {}, success: null });
});

app.post('/register', async (req, res) => {
    const { full_name, email, phone, event_name, message } = req.body;
    const errors = [];

    // Server-side validation
    if (!full_name  || full_name.trim().length  < 2)  errors.push('Full name is required.');
    if (!email      || !isValidEmail(email))          errors.push('A valid email is required.');
    if (!event_name || event_name.trim().length < 2)  errors.push('Please choose an event.');
    if (phone && !/^[0-9 +()-]{6,20}$/.test(phone))   errors.push('Phone number looks invalid.');

    if (errors.length) {
        return res.status(400).render('register', {
            user: req.session.user, errors, values: req.body, success: null
        });
    }

    try {
        await db.query(
            `INSERT INTO interest (full_name, email, phone, event_name, message)
             VALUES (?, ?, ?, ?, ?)`,
            [full_name.trim(), email.trim(), (phone||'').trim(), event_name.trim(), (message||'').trim()]
        );
        res.render('register', {
            user: req.session.user, errors: [], values: {},
            success: 'Thanks! Your interest has been registered.'
        });
    } catch (err) {
        console.error(err);
        res.status(500).render('register', {
            user: req.session.user, errors: ['Something went wrong, please try again.'],
            values: req.body, success: null
        });
    }
});

// ============================================================
// AUTH
// ============================================================

app.get('/login', (req, res) => {
    res.render('login', { user: req.session.user, error: null, msg: req.query.msg || null });
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).render('login', {
            user: null, error: 'Username and password are required.', msg: null
        });
    }

    try {
        // Parameterised query -> prevents SQL injection
        const [rows] = await db.query('SELECT * FROM user WHERE username = ? LIMIT 1', [username]);
        if (rows.length === 0) {
            return res.status(401).render('login', { user: null, error: 'Invalid credentials.', msg: null });
        }
        const ok = await bcrypt.compare(password, rows[0].password);
        if (!ok) {
            return res.status(401).render('login', { user: null, error: 'Invalid credentials.', msg: null });
        }

        req.session.user = { id: rows[0].user_id, username: rows[0].username, role: rows[0].role };
        res.redirect('/dashboard');
    } catch (err) {
        console.error(err);
        res.status(500).render('login', { user: null, error: 'Server error, try again.', msg: null });
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy(() => res.redirect('/'));
});

// ============================================================
// ADMIN DASHBOARD
// ============================================================

app.get('/dashboard', requireLogin, async (req, res) => {
    try {
        const [participants] = await db.query(
            `SELECT p.*, c.club_name
             FROM participant p
             LEFT JOIN club c ON c.club_id = p.club_id
             ORDER BY p.surname ASC`
        );
        const [interests] = await db.query(
            `SELECT * FROM interest ORDER BY submitted_at DESC LIMIT 10`
        );
        res.render('dashboard', { user: req.session.user, participants, interests });
    } catch (err) {
        console.error(err);
        res.status(500).send('Error loading dashboard');
    }
});

// ----- Edit participant (only distance + power) -----
app.get('/edit/:id', requireLogin, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM participant WHERE participant_id = ?', [req.params.id]);
        if (rows.length === 0) return res.redirect('/dashboard');
        res.render('edit', { user: req.session.user, participant: rows[0], errors: [], success: null });
    } catch (err) {
        console.error(err);
        res.redirect('/dashboard');
    }
});

app.post('/edit/:id', requireLogin, async (req, res) => {
    const { distance_travelled, power_output } = req.body;
    const errors = [];

    const dist = parseFloat(distance_travelled);
    const pwr  = parseFloat(power_output);

    if (isNaN(dist) || dist < 0) errors.push('Distance must be a non-negative number.');
    if (isNaN(pwr)  || pwr  < 0) errors.push('Power output must be a non-negative number.');

    let participant;
    try {
        const [rows] = await db.query('SELECT * FROM participant WHERE participant_id = ?', [req.params.id]);
        if (rows.length === 0) return res.redirect('/dashboard');
        participant = rows[0];
    } catch (err) {
        return res.redirect('/dashboard');
    }

    if (errors.length) {
        return res.status(400).render('edit', {
            user: req.session.user, participant, errors, success: null
        });
    }

    try {
        await db.query(
            'UPDATE participant SET distance_travelled = ?, power_output = ? WHERE participant_id = ?',
            [dist, pwr, req.params.id]
        );
        // Re-fetch
        const [rows] = await db.query('SELECT * FROM participant WHERE participant_id = ?', [req.params.id]);
        res.render('edit', {
            user: req.session.user, participant: rows[0], errors: [],
            success: 'Participant scores updated successfully.'
        });
    } catch (err) {
        console.error(err);
        res.status(500).render('edit', {
            user: req.session.user, participant, errors: ['Update failed.'], success: null
        });
    }
});

// ----- Delete participant -----
app.get('/delete', requireLogin, async (req, res) => {
    const [participants] = await db.query(
        `SELECT p.*, c.club_name
         FROM participant p LEFT JOIN club c ON c.club_id = p.club_id
         ORDER BY p.surname`
    );
    res.render('delete', { user: req.session.user, participants, message: null });
});

app.post('/delete/:id', requireLogin, async (req, res) => {
    // Server-side confirmation flag (in addition to JS confirm prompt)
    if (req.body.confirm !== 'yes') {
        return res.redirect('/delete');
    }
    try {
        await db.query('DELETE FROM participant WHERE participant_id = ?', [req.params.id]);
        const [participants] = await db.query(
            `SELECT p.*, c.club_name
             FROM participant p LEFT JOIN club c ON c.club_id = p.club_id
             ORDER BY p.surname`
        );
        res.render('delete', {
            user: req.session.user, participants, message: 'Participant deleted.'
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Delete failed');
    }
});

// ----- Search -----
app.get('/search', requireLogin, async (req, res) => {
    const { name, club } = req.query;
    let participantResults = null;
    let clubResult = null;

    try {
        if (name && name.trim() !== '') {
            const like = `%${name.trim()}%`;
            const [rows] = await db.query(
                `SELECT p.*, c.club_name
                 FROM participant p
                 LEFT JOIN club c ON c.club_id = p.club_id
                 WHERE p.first_name LIKE ? OR p.surname LIKE ?
                 ORDER BY p.surname`,
                [like, like]
            );
            participantResults = rows;
        }

        if (club && club.trim() !== '') {
            const like = `%${club.trim()}%`;
            const [clubs] = await db.query(
                `SELECT * FROM club WHERE club_name LIKE ? LIMIT 1`,
                [like]
            );
            if (clubs.length > 0) {
                const c = clubs[0];
                const [members] = await db.query(
                    `SELECT * FROM participant WHERE club_id = ? ORDER BY surname`,
                    [c.club_id]
                );
                const [[stats]] = await db.query(
                    `SELECT
                        COALESCE(SUM(distance_travelled),0) AS total_distance,
                        COALESCE(AVG(distance_travelled),0) AS avg_distance,
                        COALESCE(SUM(power_output),0)       AS total_power,
                        COALESCE(AVG(power_output),0)       AS avg_power,
                        COUNT(*)                            AS member_count
                     FROM participant WHERE club_id = ?`,
                    [c.club_id]
                );
                clubResult = { club: c, members, stats };
            } else {
                clubResult = { club: null, members: [], stats: null, notFound: true };
            }
        }

        res.render('search', {
            user: req.session.user,
            query: { name: name || '', club: club || '' },
            participantResults, clubResult
        });
    } catch (err) {
        console.error(err);
        res.status(500).send('Search failed');
    }
});

// ---------- 404 ----------
app.use((req, res) => res.status(404).render('404', { user: req.session.user }));

app.listen(PORT, () => console.log(`Cit-E Cycling running at http://localhost:${PORT}`));
