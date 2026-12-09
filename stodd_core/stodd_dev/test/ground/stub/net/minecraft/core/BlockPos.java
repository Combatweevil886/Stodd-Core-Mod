package net.minecraft.core;
/** 4.0.3: a BlockPos that keeps its place, for test/ground/GroundSeamTest.java only (ahead of the stubs on its classpath) */
public class BlockPos {
    protected int x, y, z;
    public BlockPos() { }
    public BlockPos(int x, int y, int z) { this.x = x; this.y = y; this.z = z; }
    public int m_123341_() { return x; }   // getX
    public int m_123342_() { return y; }   // getY
    public int m_123343_() { return z; }   // getZ
    public static class MutableBlockPos extends BlockPos {
        public MutableBlockPos() { }
        public MutableBlockPos m_122178_(int x, int y, int z) { this.x = x; this.y = y; this.z = z; return this; }   // set
    }
}
