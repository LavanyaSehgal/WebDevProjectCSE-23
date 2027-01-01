import { useEffect, useState } from 'react';
import axios from 'axios';
import './App.css';

const api = axios.create({ baseURL: 'http://localhost:5000/api' });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user')));
  const [events, setEvents] = useState([]);
  const [isNew, setIsNew] = useState(false);
  const [message, setMessage] = useState('');
  const [mineOnly, setMineOnly] = useState(false);

  const load = () => api.get('/events').then((res) => setEvents(res.data));
  useEffect(() => { load().catch(() => setMessage('Cannot reach the server')); }, []);

  // runs any request, shows the error if it fails, then refreshes
  const run = async (request) => {
    try {
      setMessage('');
      await request();
      await load();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Cannot reach the server');
    }
  };

  const submitAuth = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    run(async () => {
      const res = await api.post(`/auth/${isNew ? 'register' : 'login'}`, data);
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      setUser(res.data.user);
    });
  };

  const addEvent = (e) => {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    run(async () => {
      await api.post('/events', data);
      form.reset();
    });
  };

  const logout = () => {
    localStorage.clear();
    setUser(null);
    setMineOnly(false);
    setMessage('');
  };

  const shown = mineOnly ? events.filter((ev) => ev.attendees.includes(user.id)) : events;

  return (
    <main>
      <header>
        <h1>Campus Events</h1>
        {user && <button onClick={logout}>Log out {user.name}</button>}
      </header>

      {message && <p className="error">{message}</p>}

      {!user && (
        <form onSubmit={submitAuth}>
          {isNew && <input name="name" placeholder="Name" required />}
          <input name="email" type="email" placeholder="Email" required />
          <input name="password" type="password" placeholder="Password" minLength="6" required />
          <button>{isNew ? 'Sign up' : 'Log in'}</button>
          <button type="button" className="link" onClick={() => setIsNew(!isNew)}>
            {isNew ? 'I already have an account' : 'Create an account'}
          </button>
        </form>
      )}

      {user?.role === 'admin' && (
        <form onSubmit={addEvent}>
          <input name="title" placeholder="Event title" required />
          <input name="date" type="date" required />
          <input name="venue" placeholder="Venue" required />
          <input name="capacity" type="number" min="1" placeholder="Seats" required />
          <button>Add event</button>
        </form>
      )}

      {user && (
        <button className="link" onClick={() => setMineOnly(!mineOnly)}>
          {mineOnly ? 'Show all events' : 'Show my events'}
        </button>
      )}

      {shown.length === 0 && <p>No events to show yet.</p>}

      {shown.map((ev) => {
        const joined = user && ev.attendees.includes(user.id);
        const left = ev.capacity - ev.attendees.length;
        return (
          <article key={ev._id}>
            <div>
              <h2>{ev.title}</h2>
              <p>{new Date(ev.date).toLocaleDateString('en-IN')}, {ev.venue}</p>
              <p>{left} of {ev.capacity} seats left</p>
            </div>
            <div>
              {user && (joined
                ? <button onClick={() => run(() => api.delete(`/events/${ev._id}/register`))}>Cancel</button>
                : <button disabled={left <= 0} onClick={() => run(() => api.post(`/events/${ev._id}/register`))}>
                    {left <= 0 ? 'Full' : 'Register'}
                  </button>)}
              {user?.role === 'admin' && (
                <button className="link" onClick={() => run(() => api.delete(`/events/${ev._id}`))}>Delete</button>
              )}
            </div>
          </article>
        );
      })}
    </main>
  );
}