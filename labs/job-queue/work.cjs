module.exports = async job => { const end = Date.now() + 5000; while (Date.now() < end); return job.id; };
