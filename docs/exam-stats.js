(() => {
  const { url, publishableKey } = window.examStatsConfig;
  const configured = Boolean(url && publishableKey);

  async function request(path, data, accessToken) {
    if (!configured) throw new Error('Supabaseが未設定です。');
    const headers = { apikey: publishableKey, 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const response = await fetch(new URL(path, url), {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error(`集計サービスに接続できませんでした（${response.status}）。`);
    return response;
  }

  window.examStats = {
    configured,
    submit(exam, entries) {
      if (!configured || !['Speed', 'Link'].includes(exam)) return;
      return request('/rest/v1/rpc/record_production_exam_attempt', {
        attempt_id: crypto.randomUUID(),
        exam_name: exam,
        question_outcomes: entries.map(entry => entry.correct ? 2 : entry.submitted ? 1 : 0),
      });
    },
    async signIn(email, password) {
      const response = await request('/auth/v1/token?grant_type=password', { email, password });
      return (await response.json()).access_token;
    },
    async read(exam, accessToken) {
      const response = await request('/rest/v1/rpc/read_production_exam_stats', { exam_name: exam }, accessToken);
      return response.json();
    },
  };
})();
