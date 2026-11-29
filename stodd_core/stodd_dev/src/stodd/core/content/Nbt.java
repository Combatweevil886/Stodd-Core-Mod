package stodd.core.content;

import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.zip.GZIPInputStream;

/** Reads just the "size" of a structure template (.nbt, gzipped), so a new template needs no size written by hand. */
public final class Nbt {
    private Nbt() { }

    /** [x, y, z] of a structure template, or null if it cannot be read. */
    public static int[] size(byte[] file) {
        try (DataInputStream in = new DataInputStream(new GZIPInputStream(new ByteArrayInputStream(file)))) {
            int t = in.readUnsignedByte();
            if (t != 10) return null;
            in.readUTF();
            return compound(in, true);
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    public static int[] size(InputStream file) {
        try {
            return size(file.readAllBytes());
        } catch (IOException e) {
            return null;
        }
    }

    // walks a compound; at the top level returns the "size" list as soon as it is met
    private static int[] compound(DataInputStream in, boolean top) throws IOException {
        while (true) {
            int t = in.readUnsignedByte();
            if (t == 0) return null;
            String name = in.readUTF();
            if (top && t == 9 && name.equals("size")) {
                int et = in.readUnsignedByte();
                int n = in.readInt();
                if (et != 3 || n != 3) { skipList(in, et, n); continue; }
                return new int[]{in.readInt(), in.readInt(), in.readInt()};
            }
            skip(in, t);
        }
    }

    private static void skipList(DataInputStream in, int et, int n) throws IOException {
        for (int k = 0; k < n; k++) skip(in, et);
    }

    private static void skip(DataInputStream in, int t) throws IOException {
        switch (t) {
            case 1: in.skipNBytes(1); break;
            case 2: in.skipNBytes(2); break;
            case 3: case 5: in.skipNBytes(4); break;
            case 4: case 6: in.skipNBytes(8); break;
            case 7: in.skipNBytes(in.readInt()); break;
            case 8: in.skipNBytes(in.readUnsignedShort()); break;
            case 9: { int et = in.readUnsignedByte(); int n = in.readInt(); skipList(in, et, n); break; }
            case 10: compound(in, false); break;
            case 11: in.skipNBytes(4L * in.readInt()); break;
            case 12: in.skipNBytes(8L * in.readInt()); break;
            default: throw new IOException("bad tag " + t);
        }
    }
}
