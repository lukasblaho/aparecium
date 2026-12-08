// Shared helper: fetches a file from Azure DevOps, resolving PR source branch if needed.
// Expects `params` (URLSearchParams) and `pat` (string, may be empty) to be available
// in the calling script's scope.

async function fetchAzureFile(params, pat) {
  // GitHub files go through github-fetch.js (it reads its own token).
  if (typeof isGitHubParams === 'function' && isGitHubParams(params)) return fetchGitHubFile(params);

  const org = params.get('org');
  const project = params.get('project');
  const repo = params.get('repo');
  const filePath = params.get('path');
  const prId = params.get('prId');
  const branch = params.get('branch'); // explicit branch from URL version param
  const commit = params.get('commit'); // single commit (opened from a commit page)

  const headers = pat ? { 'Authorization': 'Basic ' + btoa(':' + pat) } : {};
  const base = `https://dev.azure.com/${encodeURIComponent(org)}/${encodeURIComponent(project)}`;

  // Resolve source branch: PR takes priority, then explicit branch param
  let versionParam = '';
  let commitId = null;
  let baseCommitId = null;
  if (prId) {
    const prApiUrl = `${base}/_apis/git/pullrequests/${prId}?api-version=7.1`;
    const prResp = await fetch(prApiUrl, { headers });
    if (!prResp.ok) {
      throw new Error(`Could not fetch PR #${prId}: HTTP ${prResp.status} ${prResp.statusText}`);
    }
    const prData = await prResp.json();
    // sourceRefName is like "refs/heads/feature/my-branch" → strip prefix
    const refName = prData.sourceRefName?.replace(/^refs\/heads\//, '') ?? '';
    commitId = prData.lastMergeSourceCommit?.commitId ?? null;
    baseCommitId = prData.lastMergeTargetCommit?.commitId ?? null;
    if (commitId) {
      // Pin to the exact commit so rendered line numbers match what comments anchor to
      versionParam = `&versionDescriptor.version=${commitId}&versionDescriptor.versionType=commit`;
    } else if (refName) {
      versionParam = `&versionDescriptor.version=${encodeURIComponent(refName)}&versionDescriptor.versionType=branch`;
    }
  } else if (commit) {
    // Show the file at this commit and diff it against the commit's first parent.
    commitId = commit;
    versionParam = `&versionDescriptor.version=${encodeURIComponent(commit)}&versionDescriptor.versionType=commit`;
    try {
      const cResp = await fetch(`${base}/_apis/git/repositories/${encodeURIComponent(repo)}/commits/${encodeURIComponent(commit)}?api-version=7.1`, { headers });
      if (cResp.ok) baseCommitId = (await cResp.json()).parents?.[0] ?? null;
    } catch { /* no diff then */ }
  } else if (branch) {
    versionParam = `&versionDescriptor.version=${encodeURIComponent(branch)}&versionDescriptor.versionType=branch`;
  }

  const apiUrl =
    `${base}/_apis/git/repositories/${encodeURIComponent(repo)}/items` +
    `?path=${encodeURIComponent(filePath)}&$format=text&api-version=7.1${versionParam}`;

  const resp = await fetch(apiUrl, { headers });
  if (!resp.ok) {
    const hint =
      resp.status === 401 || resp.status === 203
        ? ' — check your PAT in the extension popup (needs Code: Read).'
        : resp.status === 404
        ? ` — resource not found.\nFetched: ${apiUrl}`
        : '';
    throw new Error(`HTTP ${resp.status} ${resp.statusText}${hint}`);
  }
  return { text: await resp.text(), apiUrl, commitId, baseCommitId };
}

// Fetches the file as it was on the PR's target side, for diffing. Returns null
// when it doesn't exist there (new file, or renamed in the PR).
async function fetchAzureBaseFile(params, pat, baseCommitId) {
  if (typeof isGitHubParams === 'function' && isGitHubParams(params)) return fetchGitHubBaseFile(params, baseCommitId);
  if (!baseCommitId) return null;
  const headers = pat ? { 'Authorization': 'Basic ' + btoa(':' + pat) } : {};
  const apiUrl =
    `https://dev.azure.com/${encodeURIComponent(params.get('org'))}/${encodeURIComponent(params.get('project'))}` +
    `/_apis/git/repositories/${encodeURIComponent(params.get('repo'))}/items` +
    `?path=${encodeURIComponent(params.get('path'))}&$format=text&api-version=7.1` +
    `&versionDescriptor.version=${baseCommitId}&versionDescriptor.versionType=commit`;
  const resp = await fetch(apiUrl, { headers });
  if (resp.status === 404) return null;
  if (!resp.ok) throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
  return resp.text();
}
