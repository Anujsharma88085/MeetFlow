export function matchSuggestedAssignee(suggestedName, members = []) {
  if (!suggestedName || !suggestedName.trim()) {
    return {
      status: 'UNSPECIFIED',
      candidates: [],
    };
  }

  const query = suggestedName.trim().toLowerCase();

  const exactMatches = [];
  const partialMatches = [];

  for (const member of members) {
    const userObj = member.user || member;
    if (!userObj || !userObj.name) continue;

    const fullName = userObj.name.trim().toLowerCase();
    const firstName = fullName.split(/\s+/)[0] || '';
    const emailLocal = (userObj.email || '').split('@')[0].toLowerCase();

    const candidate = {
      id: (userObj._id || userObj.id).toString(),
      name: userObj.name,
      email: userObj.email,
      role: member.role || 'MEMBER',
    };

    if (fullName === query || firstName === query || emailLocal === query) {
      exactMatches.push(candidate);
    } else if (
      fullName.includes(query) ||
      query.includes(firstName) ||
      (query.length >= 3 && emailLocal.includes(query))
    ) {
      partialMatches.push(candidate);
    }
  }

  const matches = exactMatches.length > 0 ? exactMatches : partialMatches;

  if (matches.length === 1) {
    return { status: 'SINGLE_MATCH', candidates: matches };
  }
  if (matches.length > 1) {
    return { status: 'MULTIPLE_MATCHES', candidates: matches };
  }
  return { status: 'NO_MATCH', candidates: [] };
}
