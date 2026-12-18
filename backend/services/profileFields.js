// Require the pattern to consume the whole stored value, including any trailing newline.
const PAKISTANI_MOBILE = /^(?:03[0-9]{9}|\+923[0-9]{9})$(?![\s\S])/;
const SECONDARY_GMAIL = /^(?=[^@]{1,64}@)[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?@gmail\.com$(?![\s\S])/;

function hasProfileContacts(profile) {
    return Boolean(profile && PAKISTANI_MOBILE.test(profile.phone) && SECONDARY_GMAIL.test(profile.secondaryEmail));
}

module.exports = { PAKISTANI_MOBILE, SECONDARY_GMAIL, hasProfileContacts };
