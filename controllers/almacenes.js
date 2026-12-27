'use strict'
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo almacen--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body

		//-- Validar los datos 
		try{
            var validate_nombre = !validator.isEmpty(params.fcal_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
		if(validate_nombre){
			//-- Crear objeto de almacén
            const {fcal_nombre, fcal_estado, fcsu_id, fcus_id} = params;
            const query = `
                INSERT INTO fc_almacenes (fcal_nombre, fcal_estado, fcal_fecha_crea, fcal_fecha_mod, fcal_usuario_mod, fcsu_id, fcus_id) VALUES (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
            `;
            mysqlConnection.query(query, [fcal_nombre, fcal_estado, fcus_id, fcsu_id, fcus_id], (err, rows)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al registrar almacén!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró el almacén correctamente!",
                    almacen: rows.insertId
                });        
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Actualización de un almacen en específico--//
    update: (req, res) => {
		//--Recoger datos del almacén
		const params = req.body;
        //-- Validar los datos
        try{
            var validate_nombreup = !validator.isEmpty(params.fcal_nombre);                        
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombreup){
            //--Comprobar si nuevo almacén existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_almacenes WHERE fcal_id = "+params.fcal_id+";", (err, rowsalm)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar almacén específico!"
                    })  
                }
                if (rowsalm.length > 0) {
                    //-- Si existe --//
                    //-- Crear objeto de almacén
                    const {fcal_nombre, fcal_estado, fcsu_id, fcus_id, fcal_id} = params;
                    const query = `
                        UPDATE fc_almacenes SET fcal_nombre=?, fcal_estado=?, fcsu_id=?, fcal_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcal_usuario_mod=? WHERE fcal_id=?;
                    `;
                    //--Actualizar información del almacén--//
                    mysqlConnection.query(query, [fcal_nombre, fcal_estado, fcsu_id, fcus_id, fcal_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar almacén!",
                                error: err
                            })  
                        }
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó el almacén correctamente!",
                            almacen: rows
                        });        
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "El almacén "+params.fcal_id+" no está registrado!"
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
    //--Información de un almacen específico--//
    show: (req, res) => { 
        let idalmc = req.params.id; 

		mysqlConnection.query("SELECT * FROM fc_almacenes Where fcal_id="+idalmc, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacén!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                almacen: rows
            });        
        })
    },
    //--Información de los almacenes asignados a un producto específico con stock mayor a cero--//
    showpr: (req, res) => { 
        let idpro = req.params.idpr;
        let idsuc = req.params.ids;

		mysqlConnection.query("SELECT d.fcal_id id, a.fcal_nombre nombre, d.fcpa_almacen_principal almp, d.fcpa_cantidad stock, concat(a.fcal_nombre, ' -> ', d.fcpa_cantidad) almacen FROM fc_det_prod_almacen d Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fcpa_estado='Habilitado' and d.fcpa_cantidad > 0 and d.fcpr_id="+idpro+" and a.fcsu_id="+idsuc+" order by d.fcal_id desc;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacenes asignados a producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    almacen: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }        
        });
    },
    //--Información de los almacenes asignados a un producto específico con stock >=0 --//
    showprt: (req, res) => { 
        let idpro = req.params.idpr;

        mysqlConnection.query("SELECT d.fcal_id id, a.fcal_nombre nombre, d.fcpa_almacen_principal almp, d.fcpa_cantidad stock, concat(a.fcal_nombre, ' -> ', d.fcpa_cantidad) almacen FROM fc_det_prod_almacen d Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fcpa_estado='Habilitado' and d.fcpr_id="+idpro+" order by d.fcal_id desc;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacenes asignados a producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    almacen: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            } 
        });       
    },
     //--Información de los almacenes asignados a un producto específico con o sin stock--//
     showprcp: (req, res) => { 
        let idpro = req.params.idpr;
        let idsuc = req.params.ids;
        
		mysqlConnection.query("SELECT d.fcal_id id, a.fcal_nombre nombre, d.fcpa_almacen_principal almp, d.fcpa_cantidad stock, concat(a.fcal_nombre, ' -> ', d.fcpa_cantidad) almacen FROM fc_det_prod_almacen d Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fcpa_estado='Habilitado' and d.fcpr_id="+idpro+" and a.fcsu_id="+idsuc+" order by d.fcal_id desc;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacenes asignados a producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    almacen: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }
                   
        })
    }, 
    //--Información de los almacenes asignados a un producto específico--//
    showpro: (req, res) => { 
        let idpro = req.params.idpr;
        let idsuc = req.params.ids;
 
		mysqlConnection.query("SELECT d.fcal_id id, a.fcal_nombre nombre, d.fcpa_almacen_principal almp, d.fcpa_cantidad stock, concat(a.fcal_nombre, ' -> ', d.fcpa_cantidad) almacen FROM fc_det_prod_almacen d Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fcpr_id="+idpro+" and d.fcpa_estado='Habilitado' and a.fcsu_id="+idsuc+" order by d.fcal_id desc", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacenes asignados a producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    almacen: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty",
                    almacen: rows
                }); 
            }
                   
        })
    },
    //--Información de todos los almacenes habilitados--//
    showh: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_almacenes Where fcal_estado='Habilitado' ORDER BY fcal_nombre;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacenes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                almacen: rows
            });        
        })
    },
    //--Información de todos los almacenes registrados--// 
    showg: (req, res) => {
		mysqlConnection.query("SELECT a.*, s.fcsu_nombre sucursal FROM fc_almacenes a Inner Join fc_sucursales s On a.fcsu_id=s.fcsu_id Order BY a.fcal_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacenes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                almacen: rows
            });        
        })
    },
    //--Información de almacenes para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcal_id id, fcal_nombre nombre, 0 inpcheck FROM fc_almacenes Where fcal_estado='Habilitado' ORDER BY fcal_id;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar almacenes!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                almacen: rows
            });        
        })
    }
}

module.exports = controller;