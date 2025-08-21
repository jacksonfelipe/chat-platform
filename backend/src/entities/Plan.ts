import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('plans')
export class Plan {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ nullable: true })
  stripe_price_id?: string;

  @Column()
  name!: string;

  @Column('int')
  seat_limit!: number;

  @Column('decimal', { precision: 10, scale: 2, default: 0 })
  price!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
