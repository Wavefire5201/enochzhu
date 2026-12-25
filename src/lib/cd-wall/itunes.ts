/** Album track lists with 30-second previews, from Apple's public catalogue. */
export interface PreviewTrack {
	trackName: string;
	previewUrl: string;
	trackNumber: number;
	trackTimeMillis: number;
}

interface Song {
	collectionId: number;
	collectionName: string;
	artistName: string;
}

const plain = (text: string) =>
	text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

async function results<T>(url: string): Promise<T[]> {
	const response = await fetch(`https://itunes.apple.com/${url}`);
	if (!response.ok) throw new Error(`iTunes ${response.status}`);
	return ((await response.json()) as { results?: T[] }).results ?? [];
}

/**
 * Song search can miss a track that is plainly on the album, so this only uses
 * it to find the album, then reads the album's own track list. (Album search
 * would be more direct, but it leaves out whole albums.)
 */
export async function albumTracks(
	artist: string,
	title: string,
): Promise<PreviewTrack[]> {
	// a joint album credits each song to whoever wrote it, so go by the first name
	const lead = artist.split(/, | & /)[0];
	const found = await results<Song>(
		`search?term=${encodeURIComponent(`${lead} ${title}`)}&entity=song&limit=50`,
	);
	const byArtist = found.filter((song) =>
		plain(song.artistName).includes(plain(lead)),
	);
	const album =
		byArtist.find((song) => plain(song.collectionName) === plain(title)) ??
		byArtist.find((song) =>
			plain(song.collectionName).startsWith(plain(title)),
		);
	if (!album) return [];
	const tracks = await results<PreviewTrack>(
		`lookup?id=${album.collectionId}&entity=song`,
	);
	return tracks.filter((track) => track.previewUrl);
}

/** exact name first, then "Song" for "Song (feat. Someone)" */
export function findTrack(tracks: PreviewTrack[], name: string) {
	const wanted = plain(name);
	return (
		tracks.find((track) => plain(track.trackName) === wanted) ??
		tracks.find((track) => plain(track.trackName).startsWith(wanted))
	);
}
