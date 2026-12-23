import { toMemberSpaceRow } from './access-overview.rows';

const row = (roles: string[], isPersonal = false) => ({
  id: 's',
  name: 'Docs',
  slug: 'docs',
  logo: null,
  archivedAt: null,
  isPersonal,
  roles,
  isDirect: false,
  groups: [],
});

describe('toMemberSpaceRow', () => {
  it('keeps the highest role', () => {
    expect(toMemberSpaceRow(row(['reader', 'writer']), false).role).toBe(
      'writer',
    );
  });

  it('gives workspace admins the admin role without a membership row', () => {
    expect(toMemberSpaceRow(row([]), true).role).toBe('admin');
  });

  it('does not apply the implicit admin role to personal spaces', () => {
    expect(toMemberSpaceRow(row(['reader'], true), true).role).toBe('reader');
  });
});
