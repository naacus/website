'use strict';

// GET /api/registration/items/{id}/photo?size=small|large: the photo of a published conference
// item, read from SharePoint by the server so the site needs no SharePoint access of its own.

const { loadEventData } = require('../eventData');

const IMAGE = /^image\/(jpeg|png|gif|webp)$/;

async function getItemPhoto({ store, id, size, now = new Date(), log = () => {} }) {
  if (!store) return { status: 503 };
  let event;
  try {
    event = await loadEventData(store, { now: now.getTime() });
  } catch (error) {
    log(`item photo: event lists unavailable: ${error.message}`);
    return { status: 503 };
  }
  const item = event.items.find((x) => String(x.id) === String(id));
  if (!item || !item.photo) return { status: 404 };
  const photo = await store.readPhoto(item.photo.url, size === 'large' ? 'large' : 'small').catch((error) => {
    log(`item photo ${id}: ${error.message}`);
    return null;
  });
  if (!photo || !IMAGE.test(photo.contentType)) return { status: 404 };
  return { status: 200, body: photo.body, contentType: photo.contentType };
}

module.exports = { getItemPhoto };
