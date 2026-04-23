import { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [jobs, setJobs] = useState([]);
  const [myApplications, setMyApplications] = useState([]);
  const [applicantsByJob, setApplicantsByJob] = useState({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [registerForm, setRegisterForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "candidate",
  });

  const [loginForm, setLoginForm] = useState({
    email: "",
    password: "",
  });

  const [jobForm, setJobForm] = useState({
    title: "",
    company: "",
    location: "",
    description: "",
    salary: "",
  });

  const [coverLetters, setCoverLetters] = useState({});

  const isLoggedIn = !!token && !!user;
  const isEmployer = user?.role === "employer";
  const isCandidate = user?.role === "candidate";

  const myJobIds = useMemo(() => {
    return jobs
      .filter((job) => {
        const createdById =
          typeof job.createdBy === "object" ? job.createdBy?._id : job.createdBy;
        return createdById === user?.id;
      })
      .map((job) => job._id);
  }, [jobs, user]);

  const appliedJobIds = useMemo(() => {
    return myApplications
      .map((app) => {
        if (!app.job) return null;
        return typeof app.job === "object" ? app.job._id : app.job;
      })
      .filter(Boolean);
  }, [myApplications]);

  useEffect(() => {
    fetchJobs();
  }, []);

  useEffect(() => {
    if (isCandidate) {
      fetchMyApplications();
    }
  }, [token, user]);

  const saveAuth = (tokenValue, userValue) => {
    localStorage.setItem("token", tokenValue);
    localStorage.setItem("user", JSON.stringify(userValue));
    setToken(tokenValue);
    setUser(userValue);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setMyApplications([]);
    setApplicantsByJob({});
    setMessage("Logged out successfully.");
  };

  const apiRequest = async (path, options = {}) => {
    const headers = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };

    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong");
    }

    return data;
  };

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const data = await fetch(`${API_URL}/jobs`);
      const result = await data.json();
      setJobs(Array.isArray(result) ? result : []);
    } catch (error) {
      setMessage("Could not load jobs.");
    } finally {
      setLoading(false);
    }
  };

  const fetchMyApplications = async () => {
    try {
      const data = await apiRequest("/applications/my-applications");
      setMyApplications(Array.isArray(data) ? data : []);
    } catch (error) {
      setMyApplications([]);
    }
  };

  const loadApplicants = async (jobId) => {
    try {
      const data = await apiRequest(`/applications/job/${jobId}`);
      setApplicantsByJob((prev) => ({
        ...prev,
        [jobId]: data,
      }));
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      setMessage("");
      const data = await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(registerForm),
      });
      saveAuth(data.token, data.user);
      setMessage("Registered successfully.");
      setRegisterForm({
        name: "",
        email: "",
        password: "",
        role: "candidate",
      });
      fetchJobs();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      setMessage("");
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify(loginForm),
      });
      saveAuth(data.token, data.user);
      setMessage("Login successful.");
      setLoginForm({
        email: "",
        password: "",
      });
      fetchJobs();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    try {
      setMessage("");
      await apiRequest("/jobs", {
        method: "POST",
        body: JSON.stringify(jobForm),
      });
      setMessage("Job created successfully.");
      setJobForm({
        title: "",
        company: "",
        location: "",
        description: "",
        salary: "",
      });
      fetchJobs();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleApply = async (jobId) => {
    try {
      setMessage("");
      await apiRequest(`/applications/${jobId}`, {
        method: "POST",
        body: JSON.stringify({
          coverLetter: coverLetters[jobId] || "",
        }),
      });
      setMessage("Applied successfully.");
      setCoverLetters((prev) => ({
        ...prev,
        [jobId]: "",
      }));
      fetchMyApplications();
    } catch (error) {
      setMessage(error.message);
    }
  };

  const handleUpdateStatus = async (applicationId, status, jobId) => {
    try {
      setMessage("");
      await apiRequest(`/applications/${applicationId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setMessage("Application status updated.");
      loadApplicants(jobId);
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <div className="container">
      <header className="topbar">
        <div>
          <h1>Job Portal</h1>
          <p>Frontend connected to: {API_URL}</p>
        </div>

        <div className="topbar-right">
          {user ? (
            <>
              <span className="badge">
                {user.name} ({user.role})
              </span>
              <button className="secondary-btn" onClick={logout}>
                Logout
              </button>
            </>
          ) : (
            <span className="badge">Not logged in</span>
          )}
        </div>
      </header>

      {message && <div className="message">{message}</div>}

      {!isLoggedIn && (
        <section className="grid two-cols">
          <div className="card">
            <h2>Register</h2>
            <form onSubmit={handleRegister} className="form">
              <input
                type="text"
                placeholder="Name"
                value={registerForm.name}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, name: e.target.value })
                }
                required
              />
              <input
                type="email"
                placeholder="Email"
                value={registerForm.email}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, email: e.target.value })
                }
                required
              />
              <input
                type="password"
                placeholder="Password"
                value={registerForm.password}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, password: e.target.value })
                }
                required
              />
              <select
                value={registerForm.role}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, role: e.target.value })
                }
              >
                <option value="candidate">Candidate</option>
                <option value="employer">Employer</option>
              </select>
              <button type="submit">Register</button>
            </form>
          </div>

          <div className="card">
            <h2>Login</h2>
            <form onSubmit={handleLogin} className="form">
              <input
                type="email"
                placeholder="Email"
                value={loginForm.email}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, email: e.target.value })
                }
                required
              />
              <input
                type="password"
                placeholder="Password"
                value={loginForm.password}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, password: e.target.value })
                }
                required
              />
              <button type="submit">Login</button>
            </form>
          </div>
        </section>
      )}

      {isEmployer && (
        <section className="card">
          <h2>Create Job</h2>
          <form onSubmit={handleCreateJob} className="form">
            <input
              type="text"
              placeholder="Job title"
              value={jobForm.title}
              onChange={(e) =>
                setJobForm({ ...jobForm, title: e.target.value })
              }
              required
            />
            <input
              type="text"
              placeholder="Company"
              value={jobForm.company}
              onChange={(e) =>
                setJobForm({ ...jobForm, company: e.target.value })
              }
              required
            />
            <input
              type="text"
              placeholder="Location"
              value={jobForm.location}
              onChange={(e) =>
                setJobForm({ ...jobForm, location: e.target.value })
              }
              required
            />
            <textarea
              placeholder="Description"
              rows="4"
              value={jobForm.description}
              onChange={(e) =>
                setJobForm({ ...jobForm, description: e.target.value })
              }
              required
            />
            <input
              type="text"
              placeholder="Salary"
              value={jobForm.salary}
              onChange={(e) =>
                setJobForm({ ...jobForm, salary: e.target.value })
              }
            />
            <button type="submit">Post Job</button>
          </form>
        </section>
      )}

      <section className="card">
        <h2>Available Jobs</h2>
        {loading ? (
          <p>Loading jobs...</p>
        ) : jobs.length === 0 ? (
          <p>No jobs yet.</p>
        ) : (
          <div className="jobs-list">
            {jobs.map((job) => {
              const createdById =
                typeof job.createdBy === "object"
                  ? job.createdBy?._id
                  : job.createdBy;

              const isMyJob = createdById === user?.id;
              const alreadyApplied = appliedJobIds.includes(job._id);

              return (
                <div key={job._id} className="job-card">
                  <h3>{job.title}</h3>
                  <p>
                    <strong>Company:</strong> {job.company}
                  </p>
                  <p>
                    <strong>Location:</strong> {job.location}
                  </p>
                  <p>
                    <strong>Salary:</strong> {job.salary || "Not specified"}
                  </p>
                  <p>{job.description}</p>

                  {typeof job.createdBy === "object" && job.createdBy?.name && (
                    <p className="muted">Posted by: {job.createdBy.name}</p>
                  )}

                  {isCandidate && (
                    <div className="apply-box">
                      {alreadyApplied ? (
                        <p className="success-text">You already applied.</p>
                      ) : (
                        <>
                          <textarea
                            rows="3"
                            placeholder="Write cover letter"
                            value={coverLetters[job._id] || ""}
                            onChange={(e) =>
                              setCoverLetters((prev) => ({
                                ...prev,
                                [job._id]: e.target.value,
                              }))
                            }
                          />
                          <button onClick={() => handleApply(job._id)}>
                            Apply
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {isEmployer && isMyJob && (
                    <div className="employer-tools">
                      <button
                        className="secondary-btn"
                        onClick={() => loadApplicants(job._id)}
                      >
                        View Applicants
                      </button>

                      {applicantsByJob[job._id] && (
                        <div className="applicants-box">
                          <h4>Applicants</h4>
                          {applicantsByJob[job._id].length === 0 ? (
                            <p>No applicants yet.</p>
                          ) : (
                            applicantsByJob[job._id].map((app) => (
                              <div key={app._id} className="applicant-card">
                                <p>
                                  <strong>Name:</strong> {app.user?.name}
                                </p>
                                <p>
                                  <strong>Email:</strong> {app.user?.email}
                                </p>
                                <p>
                                  <strong>Status:</strong> {app.status}
                                </p>
                                <p>
                                  <strong>Cover Letter:</strong>{" "}
                                  {app.coverLetter || "No cover letter"}
                                </p>
                                <div className="status-row">
                                  <button
                                    onClick={() =>
                                      handleUpdateStatus(
                                        app._id,
                                        "reviewed",
                                        job._id
                                      )
                                    }
                                  >
                                    Mark Reviewed
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleUpdateStatus(
                                        app._id,
                                        "accepted",
                                        job._id
                                      )
                                    }
                                  >
                                    Accept
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleUpdateStatus(
                                        app._id,
                                        "rejected",
                                        job._id
                                      )
                                    }
                                  >
                                    Reject
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {isCandidate && (
        <section className="card">
          <h2>My Applications</h2>
          {myApplications.length === 0 ? (
            <p>No applications yet.</p>
          ) : (
            <div className="jobs-list">
              {myApplications.map((app) => (
                <div key={app._id} className="job-card">
                  <h3>{app.job?.title}</h3>
                  <p>
                    <strong>Company:</strong> {app.job?.company}
                  </p>
                  <p>
                    <strong>Location:</strong> {app.job?.location}
                  </p>
                  <p>
                    <strong>Status:</strong> {app.status}
                  </p>
                  <p>
                    <strong>Cover Letter:</strong>{" "}
                    {app.coverLetter || "No cover letter"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default App;