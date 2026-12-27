'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar una nueva requisición--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_justif = !validator.isEmpty(params.fcrq_justificacion);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_justif){
			//-- Crear objeto de requisición
            const {fcrq_justificacion, fcrq_cant_solicitada, fcrq_estado, fcrq_almacen_1, fcrq_almacen_2, fcpr_id, fcus_id} = params;
            const query = `
                INSERT INTO fc_requisiciones (fcrq_fecha, fcrq_justificacion, fcrq_cant_solicitada, fcrq_estado, fcrq_almacen_1, fcrq_almacen_2, fcpr_id, fcus_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, ?, ?);
            `;
            mysqlConnection.query(query, [fcrq_justificacion, fcrq_cant_solicitada, fcrq_estado, fcrq_almacen_1, fcrq_almacen_2, fcpr_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar requisición!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la requisición correctamente!",
                    requisicion: rows.insertId
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de una requisición en específica--//
    update: (req, res) => {
		//--Recoger datos dla requisición
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_estado = !validator.isEmpty(params.fcrq_estado);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_estado){
            //--Comprobar si nuevo requisición existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_requisiciones WHERE fcrq_id = "+params.fcrq_id+";", (err, rowrq)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar requisición específica!"
                    })  
                }
                if (rowrq.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de requisición
                    const {fcrq_justificacion, fcrq_observacion, fcrq_cant_solicitada, fcrq_cant_enviada, fcrq_estado, fcrq_autoriza, fcrq_cancela, fcrq_almacen_1, fcrq_almacen_2, fcpr_id, fcus_id, fcrq_id, tipo} = params;
                    
                    if(tipo == 'Edit'){
                        //--Modificar requisición registrada
                        let query = `
                            UPDATE fc_requisiciones SET fcrq_justificacion=?, fcrq_cant_solicitada=?, fcrq_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcrq_usuario_mod=?, fcpr_id=?, fcrq_almacen_1=?, fcrq_almacen_2=? WHERE fcrq_id=?;
                        `;
                        //--Actualizar información de la requisición--//
                        mysqlConnection.query(query, [fcrq_justificacion, fcrq_cant_solicitada, fcus_id, fcpr_id, fcrq_almacen_1, fcrq_almacen_2, fcrq_id], (err, rowsed)=>{
                            if(err){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al actualizar requisición!",
                                    error: err
                                })  
                            }
                            return res.status(200).send({
                                status: "Success",
                                message: "Se actualizó la requisición correctamente!"
                            });
                        });
                    }else{
                        //--Autorizar requisición--
                        const query = `
                            UPDATE fc_requisiciones SET fcrq_observacion=?, fcrq_cant_enviada=?, fcrq_estado='Autorizada', fcrq_autoriza=?, fcrq_fecha_autoriza=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcrq_id=?;
                        `;
                        const queryk = `
                            INSERT INTO fc_kardex (fckx_tipo, fckx_signo, fckx_fecha, fckx_cantidad, fckx_precio_costo, fckx_precio_venta, fckx_id_trc, fcpr_id, fcal_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, ?, ?);
                        `;
                        //--Actualizar información de la requisición--//
                        mysqlConnection.query(query, [fcrq_observacion, fcrq_cant_enviada, fcrq_autoriza, fcrq_id], (err, rowsaut)=>{
                            if(err){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al actualizar requisición!",
                                    error: err
                                })  
                            }
                            mysqlConnection.query("SELECT fcpr_precio_costo precioc, fcpr_precio_venta preciov FROM fc_productos Where fcpr_id="+fcpr_id+";", (error, rowspro)=>{
                                if(error){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al consultar producto específico!"
                                    })  
                                }
                                let pcosto = parseFloat(rowspro[0].precioc);
                                let pventa = parseFloat(rowspro[0].preciov);
                                //--Registrar salida de requisición en kardex --//
                                mysqlConnection.query(queryk, ['Requisición - Salida', '-', fcrq_cant_enviada, pcosto, pventa, fcrq_id, fcpr_id, fcrq_almacen_1, fcus_id], (err, rowsks)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al registrar salida en kardex de producto!",
                                            error: err
                                        });  
                                    }
                                    //--Registrar entrada de requisición en kardex --//
                                    mysqlConnection.query(queryk, ['Requisición - Entrada', '+', fcrq_cant_enviada, pcosto, pventa, fcrq_id, fcpr_id, fcrq_almacen_2, fcus_id], (err, rowske)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al registrar entrada de kardex de producto!",
                                                error: err
                                            });  
                                        }
                                        //--Actualizar stock de producto en almacen que recibe--
                                        mysqlConnection.query('Update fc_det_prod_almacen Set fcpa_cantidad=fcpa_cantidad+? Where fcpr_id=? and fcal_id=?', [fcrq_cant_enviada, fcpr_id, fcrq_almacen_2], (err, rowsalmr)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al actualizar stock en almacén que recibe!",
                                                    error: err
                                                })  
                                            }
                                            //--Actualizar stock de producto en almacen que envía--   
                                            mysqlConnection.query('Update fc_det_prod_almacen Set fcpa_cantidad=fcpa_cantidad-? Where fcpr_id=? and fcal_id=?', [fcrq_cant_enviada, fcpr_id, fcrq_almacen_1], (err, rowsalme)=>{
                                                if(err){
                                                    return res.status(500).send({
                                                        status: "Error",
                                                        message: "Error al actualizar stock en almacén que envía!",
                                                        error: err
                                                    })  
                                                }
                                                return res.status(200).send({
                                                    status: "Success",
                                                    message: "Se actualizó la requisición correctamente!"
                                                });
                                            });
                                        });
                                    });
                                });      
                            });        
                        });
                    }
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "la requisición "+params.fcrq_id+" no está registrado!"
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
    //--Información de una requisición específica--//
    show: (req, res) => { 
        let idrq = req.params.id;

		mysqlConnection.query("SELECT * FROM fc_requisiciones Where fcrq_id="+idrq, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar requisición!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                requisicion: rows
            });        
        })
    },
    //--Información de requisiciones por estado--//
    showe: (req, res) => {
        let esrq = req.params.es;
		mysqlConnection.query("SELECT * FROM fc_requisiciones Where fcrq_estado='"+esrq+"' ORDER BY fcrq_fecha desc;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar requisiciónes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                requisicion: rows
            });        
        })
    },
    //--Información de todos los requisiciónes registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT r.*, p.fcpr_codigo codigo, p.fcpr_nombre producto, (Select fcal_nombre From fc_almacenes Where fcal_id=r.fcrq_almacen_1) almce, (Select fcal_nombre From fc_almacenes Where fcal_id=r.fcrq_almacen_2) almcr, u.fcus_nombre usuarios, (select fcus_nombre from fc_usuarios where fcus_id=r.fcrq_autoriza) usuarior FROM fc_requisiciones r Inner Join fc_productos p On r.fcpr_id=p.fcpr_id Inner Join fc_usuarios u On r.fcus_id=u.fcus_id Order BY r.fcrq_fecha desc;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar requisiciónes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                requisicion: rows
            });        
        })
    }
}

module.exports = controller;