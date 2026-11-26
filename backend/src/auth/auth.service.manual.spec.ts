import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { PassageiroService } from 'src/passageiro/passageiro.service';
import { MotoristaService } from 'src/motorista/motorista.service';

describe('AuthService — testes manuais', () => {
  let service: AuthService;
  let passageiroService: { findOne: jest.Mock; create: jest.Mock };
  let motoristaService: { findOne: jest.Mock; create: jest.Mock };
  let jwtService: { signAsync: jest.Mock };

  const passageiro = {
    id: 1,
    email: 'ana@email.com',
    senha: 'senha123',
  };
  const motorista = {
    id: 2,
    email: 'bruno@email.com',
    senha: 'senha456',
  };

  beforeEach(async () => {
    passageiroService = { findOne: jest.fn(), create: jest.fn() };
    motoristaService = { findOne: jest.fn(), create: jest.fn() };
    jwtService = { signAsync: jest.fn().mockResolvedValue('token-jwt') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PassageiroService, useValue: passageiroService },
        { provide: MotoristaService, useValue: motoristaService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it.each(['senha12', 'senha1234'])(
    'CT-G-01 - deve rejeitar senha incorreta: %s',
    async (senha) => {
      // Arrange
      passageiroService.findOne.mockResolvedValue(passageiro);

      // Act
      const resultado = service.signIn('ana@email.com', senha);

      // Assert
      await expect(resultado).rejects.toThrow(NotFoundException);
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    },
  );

  it('signIn - deve autenticar passageiro e devolver o token', async () => {
    // Arrange
    passageiroService.findOne.mockResolvedValue(passageiro);

    // Act
    const resultado = await service.signIn('ana@email.com', 'senha123');

    // Assert
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: passageiro.id,
      email: passageiro.email,
      role: 'passageiro',
    });
    expect(resultado).toEqual({ access_token: 'token-jwt', role: 'passageiro' });
  });

  it('signIn - deve autenticar motorista e devolver o token', async () => {
    // Arrange
    passageiroService.findOne.mockResolvedValue(null);
    motoristaService.findOne.mockResolvedValue(motorista);

    // Act
    const resultado = await service.signIn('bruno@email.com', 'senha456');

    // Assert
    expect(motoristaService.findOne).toHaveBeenCalledWith('bruno@email.com');
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: motorista.id,
      email: motorista.email,
      role: 'motorista',
    });
    expect(resultado).toEqual({ access_token: 'token-jwt', role: 'motorista' });
  });

  it('signUpPassageiro - deve cadastrar passageiro novo e devolver o resultado', async () => {
    // Arrange
    const dto = {
      nome: 'Ana',
      email: 'ana@email.com',
      senha: 'senha123',
      celular: '81999990000',
    };
    passageiroService.findOne.mockResolvedValue(null);
    motoristaService.findOne.mockResolvedValue(null);
    passageiroService.create.mockResolvedValue(passageiro);

    // Act
    const resultado = await service.signUpPassageiro(dto);

    // Assert
    expect(passageiroService.create).toHaveBeenCalledWith(dto);
    expect(jwtService.signAsync).toHaveBeenCalledWith({
      sub: passageiro.id,
      email: passageiro.email,
      role: 'passageiro',
    });
    expect(resultado).toEqual({
      passageiro,
      access_token: 'token-jwt',
    });
  });

  it('signUpPassageiro - deve recusar e-mail já cadastrado como passageiro', async () => {
    // Arrange
    const dto = {
      nome: 'Ana',
      email: 'ana@email.com',
      senha: 'senha123',
      celular: '81999990000',
    };
    passageiroService.findOne.mockResolvedValue(passageiro);

    // Act
    const resultado = service.signUpPassageiro(dto);

    // Assert
    await expect(resultado).rejects.toThrow(ConflictException);
    expect(motoristaService.findOne).not.toHaveBeenCalled();
    expect(passageiroService.create).not.toHaveBeenCalled();
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('CT-G-02 - deve recusar e-mail já cadastrado como motorista', async () => {
    // Arrange
    const dto = {
      nome: 'Ana',
      email: 'ana@email.com',
      senha: 'senha123',
      celular: '81999990000',
    };
    passageiroService.findOne.mockResolvedValue(null);
    motoristaService.findOne.mockResolvedValue({
      id: 2,
      email: dto.email,
      senha: 'senha456',
    });

    // Act
    const resultado = service.signUpPassageiro(dto);

    // Assert
    await expect(resultado).rejects.toThrow(ConflictException);
    expect(passageiroService.create).not.toHaveBeenCalled();
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });
});
