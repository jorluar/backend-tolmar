'use strict'
 
const { promisify } = require('util');
const mysql = require('mysql2');

const vhost = 'mysql.railway.internal';
const vuser = 'root';
const vpasw = 'oZwrpbWMwOmqZWKLonBpzZxDcLyldoiC';
const vnamedb = 'railway';
const vport = '3306';

const pool = mysql.createPool({
    host: vhost,
    user: vuser,
    password: vpasw,
    database: vnamedb,
    port: vport
});

pool.getConnection((err, connection)=>{
    if(err){
        if(err.code == 'PROTOCOL_CONNECTION_LOST'){
            console.error('DATABASE CONNECTION WAS CLOSED.!');
        }
        if(err.code == 'ER_CON_COUNT_ERROR'){
            console.error('DATABASE HAS TO MANY CONNECTIONS');
        }
        if(err.code == 'ECONNREFUSED'){
            console.error('DATABASE CONNECTION WAS REFUSED');
        }
    }
    if(connection) connection.release();
    console.log('DB is connected.!')
    return;
});

//--Promisify Pool Query -- Convertir a promises lo que antes estaba en call back
pool.query = promisify(pool.query);

module.exports = pool;

/**
 * LOCAL
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'db_pos_marquez',
    port: 3306

    host: 'altaria.proxy.rlwy.net',
    user: 'root',
    password: 'oZwrpbWMwOmqZWKLonBpzZxDcLyldoiC',
    database: 'railway',
    port: 43025

    host: vhost,
    user: vuser,
    password: vpasw,
    database: vnamedb,
    port: vport
 * 
 */