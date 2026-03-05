import React, { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, RoundedBox, ContactShadows, Billboard } from '@react-three/drei';
import { motion } from 'motion/react';
import { X, RotateCcw, ZoomIn, ZoomOut, Sun } from 'lucide-react';
import { Board, Clues } from '../utils/skyscraperLogic';
import * as THREE from 'three';

interface CityViewProps {
    board: Board;
    clues: Clues;
    onClose: () => void;
}

// Vibrant, distinct colors for buildings (Light Theme)
const getBuildingColor = (height: number) => {
    const colors = [
        '#f1f5f9', // 0 (empty)
        '#86efac', // 1 - Green
        '#93c5fd', // 2 - Blue
        '#fca5a5', // 3 - Red
        '#fde047', // 4 - Yellow
        '#c4b5fd', // 5 - Violet
        '#fdba74', // 6 - Orange
        '#67e8f9', // 7+ - Cyan
    ];
    return colors[height] || '#cbd5e1';
};

const Building = ({ position, height, value }: { position: [number, number, number], height: number, value: number }) => {
    const [hovered, setHovered] = useState(false);
    
    // Animate scale on mount
    const [scale, setScale] = useState(0);
    useFrame((state, delta) => {
        if (scale < 1) {
            setScale(Math.min(1, scale + delta * 3));
        }
    });

    const color = getBuildingColor(value);
    
    // Building geometry configuration
    const floorHeight = 0.4;
    const separatorHeight = 0.05;
    const totalFloorHeight = floorHeight + separatorHeight;
    // Calculate top position for the number
    const topPosition = (value * floorHeight) + ((value - 1) * separatorHeight);

    return (
        <group position={position}>
            <group scale={[scale, scale, scale]}>
                {Array.from({ length: value }).map((_, i) => (
                    <group key={i} position={[0, i * totalFloorHeight, 0]}>
                        {/* Floor Block */}
                        <RoundedBox
                            args={[0.8, floorHeight, 0.8]} 
                            radius={0.05} 
                            smoothness={4}
                            position={[0, floorHeight / 2, 0]}
                            onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
                            onPointerOut={(e) => { e.stopPropagation(); setHovered(false); }}
                            castShadow
                            receiveShadow
                        >
                            <meshStandardMaterial 
                                color={hovered ? '#fbbf24' : color} 
                                roughness={0.2}
                                metalness={0.1}
                            />
                        </RoundedBox>
                        
                        {/* Separator Line (Dark inset between floors) */}
                        {i < value - 1 && (
                            <mesh position={[0, floorHeight + separatorHeight / 2, 0]} receiveShadow>
                                <boxGeometry args={[0.72, separatorHeight, 0.72]} />
                                <meshStandardMaterial color="#334155" roughness={0.8} />
                            </mesh>
                        )}
                    </group>
                ))}
            </group>
            
            {/* Number on top - Billboarded for consistent readability */}
            <Billboard position={[0, topPosition + 0.15, 0]}>
                <Text
                    fontSize={0.2}
                    color="#1e293b" // Dark text
                    anchorX="center"
                    anchorY="middle"
                    fontWeight="bold"
                    outlineWidth={0.02}
                    outlineColor="white"
                >
                    {value}
                </Text>
            </Billboard>
        </group>
    );
};

const ClueMarker = ({ position, value }: { position: [number, number, number], value: number }) => {
    if (value === 0) return null;
    return (
        <Billboard position={position}>
            <Text
                fontSize={0.2}
                color="#334155" // Dark slate for contrast against light ground
                anchorX="center"
                anchorY="middle"
                fontWeight="900" // Extra bold
                outlineWidth={0.02}
                outlineColor="#f1f5f9" // Light outline to separate from potential building overlap
            >
                {value}
            </Text>
        </Billboard>
    );
};

const Scene = ({ board, clues }: { board: Board, clues: Clues }) => {
    const size = board.length;
    const offset = (size - 1) / 2;

    return (
        <group>
            {/* Ground */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
                <planeGeometry args={[size + 6, size + 6]} />
                <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
            </mesh>
            
            {/* Grid Helper - Subtle */}
            <gridHelper args={[size, size, 0xcbd5e1, 0xe2e8f0]} position={[0, 0.01, 0]} />

            {/* Buildings */}
            {board.map((row, r) =>
                row.map((val, c) => {
                    if (val === 0) return null;
                    const x = c - offset;
                    const z = r - offset;
                    return (
                        <Building 
                            key={`${r}-${c}`} 
                            position={[x, 0, z]} 
                            height={val} 
                            value={val} 
                        />
                    );
                })
            )}

            {/* Clues - Lifted up slightly */}
            {/* Top (z = -offset - 1) */}
            {clues.top.map((clue, i) => (
                <ClueMarker 
                    key={`top-${i}`} 
                    value={clue} 
                    position={[i - offset, 0.1, -offset - 0.6]} 
                />
            ))}
            {/* Bottom (z = offset + 1) */}
            {clues.bottom.map((clue, i) => (
                <ClueMarker 
                    key={`bottom-${i}`} 
                    value={clue} 
                    position={[i - offset, 0.1, offset + 0.6]} 
                />
            ))}
            {/* Left (x = -offset - 1) */}
            {clues.left.map((clue, i) => (
                <ClueMarker 
                    key={`left-${i}`} 
                    value={clue} 
                    position={[-offset - 0.6, 0.1, i - offset]} 
                />
            ))}
            {/* Right (x = offset + 1) */}
            {clues.right.map((clue, i) => (
                <ClueMarker 
                    key={`right-${i}`} 
                    value={clue} 
                    position={[offset + 0.6, 0.1, i - offset]} 
                />
            ))}
        </group>
    );
};

export const CityView: React.FC<CityViewProps> = ({ board, clues, onClose }) => {
    const controlsRef = useRef<any>(null);

    const resetView = () => {
        if (controlsRef.current) {
            controlsRef.current.reset();
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-100/90 backdrop-blur-sm overflow-hidden select-none">
            <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="relative w-full h-full flex flex-col items-center justify-center"
            >
                {/* Controls Overlay */}
                <div className="absolute top-4 left-4 right-4 flex justify-between items-start z-50 pointer-events-none">
                    <div className="text-slate-800 pointer-events-auto bg-white/80 p-4 rounded-xl backdrop-blur-md shadow-lg border border-white/50">
                        <h2 className="text-2xl font-bold mb-1 flex items-center gap-2">
                            <Sun className="w-6 h-6 text-amber-500" />
                            3D 城市视图
                        </h2>
                        <p className="text-slate-500 text-sm mb-2">左键旋转 • 右键平移 • 滚轮缩放</p>
                        <div className="flex gap-2">
                            <button onClick={resetView} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors text-slate-600" title="重置视角">
                                <RotateCcw className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                    
                    <button 
                        onClick={onClose}
                        className="pointer-events-auto p-2 bg-white hover:bg-slate-100 rounded-full text-slate-500 hover:text-slate-800 transition-colors shadow-md"
                    >
                        <X className="w-8 h-8" />
                    </button>
                </div>

                {/* 3D Canvas */}
                <div className="w-full h-full cursor-move">
                    <Canvas shadows camera={{ position: [6, 8, 6], fov: 40 }}>
                        <color attach="background" args={['#f8fafc']} />
                        <fog attach="fog" args={['#f8fafc', 12, 30]} />
                        
                        {/* Lighting - Bright Day Setup */}
                        <ambientLight intensity={0.7} />
                        <hemisphereLight intensity={0.4} groundColor="#f1f5f9" color="#ffffff" />
                        
                        <directionalLight 
                            position={[10, 15, 10]} 
                            intensity={1.2} 
                            castShadow 
                            shadow-mapSize={[2048, 2048]}
                            shadow-bias={-0.0001}
                        >
                            <orthographicCamera attach="shadow-camera" args={[-10, 10, 10, -10]} />
                        </directionalLight>
                        
                        {/* Fill light for shadows */}
                        <pointLight position={[-10, 5, -10]} intensity={0.5} color="#bae6fd" />

                        {/* Controls */}
                        <OrbitControls 
                            ref={controlsRef}
                            enableDamping 
                            dampingFactor={0.05} 
                            minDistance={3} 
                            maxDistance={25} 
                            maxPolarAngle={Math.PI / 2 - 0.05} // Prevent going below ground
                            autoRotate={false}
                            autoRotateSpeed={0.5}
                        />

                        {/* Scene Content */}
                        <Scene board={board} clues={clues} />
                        
                        {/* Soft Contact Shadows for grounding */}
                        <ContactShadows 
                            position={[0, 0, 0]} 
                            opacity={0.4} 
                            scale={20} 
                            blur={2} 
                            far={4.5} 
                        />
                    </Canvas>
                </div>
            </motion.div>
        </div>
    );
};

