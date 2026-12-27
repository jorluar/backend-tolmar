'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo división--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fcds_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de división
            const {fcds_codigo, fcds_nombre, fcds_estado, fcus_id} = params;
            const query = `
                INSERT INTO fc_divisiones (fcds_codigo, fcds_nombre, fcds_estado, fcds_fecha_crea, fcds_fecha_mod, fcds_usuario_mod, fcus_id) VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);
            `;
            mysqlConnection.query(query, [fcds_codigo, fcds_nombre, fcds_estado, fcus_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar división!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la división correctamente!",
                    division: rows.insertId
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de una división específica--//
    update: (req, res) => {
		//--Recoger datos dla división
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombreup = !validator.isEmpty(params.fcds_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombreup){
            //--Comprobar si nuevo división existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_divisiones WHERE fcds_id = "+params.fcds_id+";", (err, rowsum)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar división específica!"
                    })  
                }
                if (rowsum.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de división
                    const {fcds_codigo, fcds_nombre, fcds_estado, fcus_id, fcds_id} = params;
                    const query = `
                        UPDATE fc_divisiones SET fcds_codigo=?, fcds_nombre=?, fcds_estado=?, fcds_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcds_usuario_mod=? WHERE fcds_id=?;
                    `;
                    //--Actualizar información dla división--//
                    mysqlConnection.query(query, [fcds_codigo, fcds_nombre, fcds_estado, fcus_id, fcds_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar división!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la división correctamente!",
                            division: rows
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "La división "+params.fcds_id+" no está registrado!"
                    });  
                }
            });
        }else{
            return res.status(500).send({
                //--Validación de datos enviados incorrecta--//
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}); 
		}
    },
    //--Información de una división específica--//
    show: (req, res) => { 
        let idum = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_divisiones Where fcds_id="+idum, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar división!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                division: rows
            });        
        })
    },
    //--Información de todas las unidades de medida registradas--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_divisiones Order BY fcds_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar división!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                division: rows
            });        
        })
    },
    //--Información de división para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcds_id id, fcds_nombre nombre FROM fc_divisiones ORDER BY fcds_nombre;", (error, rows)=>{
            if(error){
                //console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar división!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                division: rows
            });        
        })
    }
}

module.exports = controller;