'use strict'
const fs = require('node:fs')
const path = require('path')
const validator = require('validator')
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo producto--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
        const datAlmacen = params.arrAlmacen;
        const datPrecios = params.arrPrecios;
        /*console.log('params: ' + JSON.stringify(params))
        console.log('datAlm: ' + JSON.stringify(datAlmacen))
        console.log('datAlm: ' + JSON.stringify(datPrecios))*/

		//-- Validar los datos
		try{
            var validate_nombre = !validator.isEmpty(params.fcpr_codigo);
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}); 
        }
		if(validate_nombre){
            //console.log('validate ok')
            //-- Crear objeto de producto
            const {fcpr_codigo, fcpr_nombre, fcpr_descripcion, fcpr_cant_min, fcpr_precio_costo, fcpr_precio_venta, fcpr_estado, fcca_id, fcun_id, fcus_id, fcpa_almacen_principal, fcpr_pc_desc_linea, fcpr_desc_linea, fcpr_margen, fcpr_isv, tipodsrb, fcpr_pre_mayor, fcpr_cod_barra, multiprec} = params;
            
            let vicon = fcpr_codigo+'.jpg';
            //--Verificar si existe registrada el RTN que llega via post
            mysqlConnection.query("SELECT fcpr_estado sts FROM fc_productos WHERE fcpr_codigo = '"+fcpr_codigo+"';", (err, rowpr)=>{
                if(err){
                    console.log(err)
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar producto específico!"
                    });  
                }
                if (rowpr.length > 0) {
                    let stse = rowpr[0].sts;
                    
                    return res.status(200).send({
                        status: "Success",
                        type: "Existe",
                        message: "Producto ya existe!",
                        sts: stse
                    }); 
                }else{
                    const query = `
                        INSERT INTO fc_productos (fcpr_codigo, fcpr_nombre, fcpr_descripcion, fcpr_cant_min, fcpr_precio_costo, fcpr_precio_venta, fcpr_stock, fcpr_estado, fcpr_fecha_crea, fcpr_fecha_mod, fcpr_usuario_mod, fcpr_desc_linea, fcpr_pc_desc_linea, fcpr_margen, fcpr_isv, fcpr_tipodsrb, fcpr_icon, fcpr_pre_mayor, fcpr_cod_barra, fcpr_multiprecio, fcca_id, fcun_id, fcus_id) VALUES (?, ?, ?, ?, ?, ?, 0, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                    `;
                    mysqlConnection.query(query, [fcpr_codigo, fcpr_nombre, fcpr_descripcion, fcpr_cant_min, fcpr_precio_costo, fcpr_precio_venta, fcpr_estado, fcus_id, fcpr_desc_linea, fcpr_pc_desc_linea, fcpr_margen, fcpr_isv, tipodsrb, vicon, fcpr_pre_mayor, fcpr_cod_barra, multiprec, fcca_id, fcun_id, fcus_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al registrar producto!",
                                error: err
                            })  
                        }
                        let insertProd = rows.insertId;
                        let alprinc='No';
                        //--Registrar detalle de almacenes del producto--//
                        datAlmacen.forEach((almacen) => {
                            alprinc='No';
                            if(almacen.id === fcpa_almacen_principal){
                                alprinc = 'Si';
                            }
                            mysqlConnection.query("INSERT INTO fc_det_prod_almacen (fcpa_cantidad, fcpa_estado, fcpa_almacen_principal, fcpa_fecha_mod, fcal_id, fcpr_id, fcus_id) VALUES (0, 'Habilitado', ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [alprinc, almacen.id, insertProd, fcus_id], (err, rowsd)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar detalle de almacenes para el producto.",
                                        error: err
                                    }); 
                                }    
                            });
                        });
                        if(multiprec == 'Si'){
                            datPrecios.forEach((precio) => {
                                mysqlConnection.query("INSERT INTO fc_det_precios (fcdp_valor, fcdp_estado, fcdp_mayorista, fcdp_totuni, fcdp_fecha_mod, fcun_id, fcpr_id) VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);", [precio.valor, precio.estado, precio.mayorista, precio.totuni, precio.id, insertProd], (err, rowsp)=>{
                                    if(err){
                                        return res.status(500).send({
                                            status: "Error",
                                            message: "Error al registrar detalle de precios para el producto.",
                                            error: err
                                        }); 
                                    }    
                                });
                            });
                        }
                        return res.status(200).send({
                            status: "Success",
                            type: "Ok",
                            message: "Se registró el producto correctamente!",
                            product: rows.insertId
                        });  
                    });
                }
            });
		}else{
			return res.status(500).send({
				status: "Error",
				message: "Datos vacíos, intente de nuevo!"
			}) 
		}
	},
    //--Registrar un nuevo ajuste +/- de producto--//
    saveAp: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body
    },
    //--Actualización de un producto en específico--//
    update: (req, res) => {
		//--Recoger datos del producto
		const params = req.body;
        const datAlmacen = params.arrAlmacen;
        const datPrecios = params.arrPrecios;

        //-- Validar los datos
        try{
            var validate_nombre = !validator.isEmpty(params.fcpr_codigo);                    
        }catch(err){
            return res.status(500).send({
				status: "Error",
				message: "Faltan parámetros, intente de nuevo!"
			}) 
        }
        if(validate_nombre){
            //--Comprobar si nuevo producto existe en base de datos--//
            mysqlConnection.query("SELECT * FROM fc_productos WHERE fcpr_id = "+params.fcpr_id+";", (err, product)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al buscar producto específico!"
                    })  
                }
                if (product.length > 0) {
                    //-- Si existe -- //
                    //-- Crear objeto de producto
                    const {fcpr_id, fcpr_codigo, fcpr_nombre, fcpr_descripcion, fcpr_cant_min, fcpr_precio_costo, fcpr_precio_venta, fcpr_estado, fcpr_desc_linea, fcpr_pc_desc_linea, fcpr_margen, fcca_id, fcun_id, fcus_id, edCheck, fcpa_almacen_principal, fcpr_isv, tipodsrb, fcpr_pre_mayor, fcpr_cod_barra, multiprec} = params;
                    const query = `
                        UPDATE fc_productos SET fcpr_codigo=?, fcpr_nombre=?, fcpr_descripcion=?, fcpr_cant_min=?, fcpr_precio_costo=?, fcpr_precio_venta=?, fcpr_estado=?, fcpr_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcpr_usuario_mod=?, fcpr_desc_linea=?, fcpr_pc_desc_linea=?, fcpr_margen=?, fcpr_isv=?, fcpr_tipodsrb=?, fcca_id=?, fcun_id=?, fcpr_pre_mayor=?, fcpr_cod_barra=?, fcpr_multiprecio=? WHERE fcpr_id=?;
                    `;
                    //--Actualizar información del producto--//
                    mysqlConnection.query(query, [fcpr_codigo, fcpr_nombre, fcpr_descripcion, fcpr_cant_min, fcpr_precio_costo, fcpr_precio_venta, fcpr_estado, fcus_id, fcpr_desc_linea, fcpr_pc_desc_linea, fcpr_margen, fcpr_isv, tipodsrb, fcca_id, fcun_id, fcpr_pre_mayor, fcpr_cod_barra, multiprec, fcpr_id], (err, rows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al actualizar producto!",
                                error: err
                            })  
                        }
                        /** Actualizar almacen principal */
                        mysqlConnection.query("UPDATE fc_det_prod_almacen SET fcpa_almacen_principal='No', fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcpr_id="+fcpr_id, (err, rowsuppn)=>{
                            if(err){
                                return res.status(500).send({
                                    status: "Error",
                                    message: "Error al establecer almacen principal en No a producto específico!"
                                })  
                            }
                            mysqlConnection.query("UPDATE fc_det_prod_almacen SET fcpa_almacen_principal='Si', fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcpr_id = "+fcpr_id+" and fcpa_estado='Habilitado' and fcal_id="+fcpa_almacen_principal+";", (err, rowsupps)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al establecer almacen principal en Si a producto específico!"
                                    })  
                                }
                                /** verificar si hubo cambios en checkbox */
                                if(edCheck == 'Si'){
                                    //--Establecer como inactivos los almacenes asignados al producto--//
                                    mysqlConnection.query("UPDATE fc_det_prod_almacen SET fcpa_estado='Deshabilitado', fcpa_almacen_principal='No', fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcpr_id = "+fcpr_id+";", (err, rowsup)=>{
                                        if(err){
                                            return res.status(500).send({
                                                status: "Error",
                                                message: "Error al deshabilitar producto específico!"
                                            })  
                                        }
                                        var alprinc='No';
                                        //--Actualizar almacenes asignados al producto--//
                                        datAlmacen.forEach((almacen) => {
                                            alprinc='No';
                                            mysqlConnection.query('Select * From fc_det_prod_almacen Where fcal_id=? and fcpr_id=?;', [almacen.id, fcpr_id], (err, rowsd)=>{
                                                if(err){
                                                    return res.status(500).send({
                                                        status: "Error",
                                                        message: "Error al buscar almacen asignado a producto.",
                                                        error: err
                                                    }); 
                                                } 
                                                if(almacen.id === fcpa_almacen_principal){
                                                    alprinc = 'Si';
                                                }else{
                                                    alprinc = 'No';
                                                }
                                                //--Validar si almacen que viene en array ya existe en la BD
                                                if (rowsd.length > 0) {
                                                    //--Ya existe, se procede a habilitar--//
                                                    mysqlConnection.query("UPDATE fc_det_prod_almacen Set fcpa_estado='Habilitado', fcpa_almacen_principal=?, fcpa_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcal_id=? AND fcpr_id=?;", [alprinc, almacen.id, fcpr_id], (err, rowsh)=>{
                                                        if(err){
                                                            return res.status(500).send({
                                                                status: "Error",
                                                                message: "Error al habilitar almacen asignado al producto.",
                                                                error: err
                                                            }); 
                                                        } 
                                                    });
                                                }else{
                                                    //--No existe, se procede a registrar--//
                                                    mysqlConnection.query("INSERT INTO fc_det_prod_almacen (fcpa_cantidad, fcpa_estado, fcpa_almacen_principal, fcpa_fecha_mod, fcal_id, fcpr_id, fcus_id) VALUES (0, 'Habilitado', ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [alprinc, almacen.id, fcpr_id, fcus_id], (err, rowsn)=>{
                                                        if(err){
                                                            return res.status(500).send({
                                                                status: "Error",
                                                                message: "Error al registrar almacen asignado al producto.",
                                                                error: err
                                                            }); 
                                                        } 
                                                    });
                                                }
                                            });
                                        });
                                        if(multiprec == 'Si'){
                                             mysqlConnection.query("DELETE FROM fc_det_precios WHERE fcpr_id="+fcpr_id, (err, rowsd)=>{
                                                if(err){
                                                    return res.status(500).send({
                                                        status: "Error",
                                                        message: "Error al eliminar detalle de precios para el producto.",
                                                        error: err
                                                    }); 
                                                }   
                                                datPrecios.forEach((precio) => {
                                                    mysqlConnection.query("INSERT INTO fc_det_precios (fcdp_valor, fcdp_estado, fcdp_mayorista, fcdp_totuni, fcdp_fecha_mod, fcun_id, fcpr_id) VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);", [precio.valor, precio.estado, precio.mayorista, precio.totuni, precio.id, fcpr_id], (err, rowsp)=>{
                                                        if(err){
                                                            return res.status(500).send({
                                                                status: "Error",
                                                                message: "Error al registrar detalle de precios para el producto.",
                                                                error: err
                                                            }); 
                                                        }    
                                                    });
                                                });
                                            });
                                        }
                                        return res.status(200).send({
                                            status: "Success",
                                            message: "Se actualizó el producto correctamente!"
                                        }); 
                                    });
                                }else{
                                    if(multiprec == 'Si'){
                                        mysqlConnection.query("DELETE FROM fc_det_precios WHERE fcpr_id="+fcpr_id, (err, rowsd)=>{
                                            if(err){
                                                return res.status(500).send({
                                                    status: "Error",
                                                    message: "Error al eliminar detalle de precios para el producto.",
                                                    error: err
                                                }); 
                                            }   
                                            datPrecios.forEach((precio) => {
                                                mysqlConnection.query("INSERT INTO fc_det_precios (fcdp_valor, fcdp_estado, fcdp_mayorista, fcdp_totuni, fcdp_fecha_mod, fcun_id, fcpr_id) VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?);", [precio.valor, precio.estado, precio.mayorista, precio.totuni, precio.id, fcpr_id], (err, rowsp)=>{
                                                        if(err){
                                                            return res.status(500).send({
                                                                status: "Error",
                                                                message: "Error al registrar detalle de precios para el producto.",
                                                                error: err
                                                            }); 
                                                        }    
                                                    });
                                            });
                                        });
                                    }
                                    return res.status(200).send({
                                        status: "Success",
                                        message: "Se actualizó el producto correctamente!"
                                    });  
                                }
                            }); 
                        });      
                    }); 
                }else{
                    return res.status(500).send({
                        status: "Empty",
                        message: "El producto "+params.fcpr_id+" no está registrado!"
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
    //--Actualización de descuento para una categoría de productos--//
    updatedesc: (req, res) => {
		//--Recoger datos del producto
		const params = req.body;
        //-- Crear objeto de producto
        const {vdescuento, fcca_id, vfechaf, fcus_id} = params;
        const query = `
            UPDATE fc_productos SET fcpr_pc_desc_linea=?, fcpr_desc_linea=((fcpr_precio_venta * ?) /100), fcpr_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcca_id=? And fcpr_estado='Habilitado' And fcpr_precio_venta > 0;
        `;
        //--Actualizar información del producto--//
        mysqlConnection.query(query, [vdescuento, vdescuento, fcca_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar producto!",
                    error: err
                })  
            }
            //--Crear registro de descuento--/
            mysqlConnection.query("Insert Into fc_descuento_categoria (fcdct_fecha_fin, fcdct_valor, fcdct_fecha_mod, fcca_id, fcus_id) Values (?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?)", [vfechaf, vdescuento, fcca_id, fcus_id], (err, rowsct)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al ingresar registro de descuento de categoría de producto!",
                        error: err
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    message: "Se ingresó el descuento para la categoría de productos correctamente!"
                });
            });
        });
    },
    //--Actualizar estado de producto
    updatepro: (req, res) => {
		//--Recoger datos del producto
		const params = req.body;
        //-- Crear objeto de producto
        const {fcpr_estado, fcus_id, fcpr_id} = params;
        const query = `
            UPDATE fc_productos SET fcpr_estado=?, fcpr_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcpr_usuario_mod=? WHERE fcpr_id=?;
        `;
        //--Actualizar información del producto--//
        mysqlConnection.query(query, [fcpr_estado, fcus_id, fcpr_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar estado de producto!",
                    error: err
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Producto actualizado correctamente!"
            });
        });
    },
    //--Información de un producto específico--//
    showpe: (req, res) => { 
        let idprod = req.params.id;
        
		mysqlConnection.query("SELECT * FROM fc_productos p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Where p.fcpr_id="+idprod, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    product: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de stock de un producto por almacen en ventas registradas--//
    showstk: (req, res) => { 
        let idprod = req.params.id;
        let idalmac = req.params.ida;
        let mod = req.params.md;
        let query='';
        if(mod == 'Nventa'){
            query = "Select IFNULL(Sum(d.fcdv_cantidad),0) stockp, d.fcal_id almacen from fc_ventas v Inner Join fc_det_ventas d On v.fcvta_id = d.fcvta_id Where v.fcvta_estado=1 And d.fcpr_id="+idprod+" And Date(v.fcvta_fecha) = Date(DATE_SUB(NOW(), INTERVAL 6 HOUR)) GROUP BY d.fcal_id;";
        }else{
            query = "Select (select fcpa_cantidad from fc_det_prod_almacen where fcpa_estado='habilitado' and fcpr_id=d.fcpr_id and fcal_id=d.fcal_id)-(IFNULL(Sum(d.fcdv_cantidad),0)) stockp from fc_ventas v Inner Join fc_det_ventas d On v.fcvta_id = d.fcvta_id Where v.fcvta_estado=1 And d.fcpr_id="+idprod+" And d.fcal_id="+idalmac+" and Date(v.fcvta_fecha) = Date(DATE_SUB(NOW(), INTERVAL 6 HOUR));";
        }
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información de stock de un producto por almacen--//
    showstproal: (req, res) => { 
        let idprod = req.params.id;
        let idalmac = req.params.ida;

        let query = "select fcpa_cantidad cant from fc_det_prod_almacen where fcpr_id="+idprod+" and fcal_id="+idalmac+";";
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar stock de producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows[0].cant
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Inventario de producto por almacén
    showdtalm: (req, res) => { 
        let idprod = req.params.id;
        let idsuc = req.params.ids;
        
        let query = "Select a.fcal_nombre almacen, d.fcpa_cantidad cant from fc_det_prod_almacen d inner Join fc_almacenes a on d.fcal_id=a.fcal_id where d.fcpr_id="+idprod+" and a.fcsu_id="+idsuc+" order by a.fcal_nombre;";
        
		mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al consultar stock por alamcén de producto!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });  
            }     
        })
    },
    //--Información de todos los productos habilitados--//
    showph: (req, res) => {
		mysqlConnection.query("SELECT * FROM fc_productos Where fcpr_estado='Habilitado' ORDER BY fcpr_codigo limit 20000;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        })
    },
    //--Listar todos los productos habilitados y que tengan asignado mas de un almacen*/
    showproma: (req, res) => {
        let querc = "Select c1.id, (select concat(fcpr_codigo, '-', fcpr_nombre) from fc_productos where fcpr_id = c1.id) nombre From (Select fcpr_id id, count(fcpr_id) conteo From fc_det_prod_almacen Group By fcpr_id Having conteo > 1) c1";

        mysqlConnection.query(querc, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al contar productos duplicados!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            }); 
        });
    },
    //--Información de todos los productos habilitados para select--//
    showsl: (req, res) => {
		mysqlConnection.query("SELECT fcpr_id id, concat(fcpr_codigo,' -> ',fcpr_nombre, ' -> ', IFNULL(fcpr_cod_barra,'')) nombre, fcpr_nombre producto, fcpr_codigo codigo, fcpr_precio_costo precio, fcpr_precio_venta preciov, fcpr_margen margen, fcpr_isv pisv, fcpr_icon icon FROM fc_productos Where fcpr_estado='Habilitado' ORDER BY fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        });
    },
    /** Todos los productos para select de kardex */
    showslk: (req, res) => {
		mysqlConnection.query("SELECT fcpr_id id, concat(fcpr_codigo,' - ',fcpr_nombre) nombre, fcpr_stock stock FROM fc_productos ORDER BY fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        });
    },
    //--Información de todos los productos habilitados para select--//
    showslc: (req, res) => {
		mysqlConnection.query("SELECT fcpr_id id, concat(fcpr_codigo,' - ',fcpr_nombre) nombre, concat(fcpr_codigo,' - ',fcpr_nombre, ' - ', IFNULL(fcpr_cod_barra,'')) nombrevt, fcpr_nombre producto, fcpr_codigo codigo, fcpr_precio_costo precio, fcpr_precio_venta preciov, fcpr_desc_linea dlinea, fcpr_pc_desc_linea pcdlinea, fcpr_icon icon, fcpr_pre_mayor preciomy, fcpr_multiprecio multip, fcun_id iduni, fcpr_stock stock, fcpr_isv visv FROM fc_productos Where fcpr_estado='Habilitado' ORDER BY fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        });
    },
        //--Información de todos los productos habilitados para select--//
        showslv: (req, res) => {
            mysqlConnection.query("SELECT fcpr_id id, concat(fcpr_codigo,' - ',fcpr_nombre) nombre, concat(fcpr_codigo,' - ',fcpr_nombre, ' - ', IFNULL(fcpr_cod_barra,'')) nombrevt, fcpr_nombre producto, fcpr_codigo codigo, fcpr_precio_costo precio, fcpr_precio_venta preciov, fcpr_desc_linea dlinea, fcpr_pc_desc_linea pcdlinea, fcpr_icon icon, fcpr_pre_mayor preciomy, fcpr_multiprecio multip, fcun_id iduni FROM fc_productos Where fcpr_estado='Habilitado' and fcpr_stock > 0 ORDER BY fcpr_nombre;", (error, rows)=>{
                if(error){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al listar productos!"
                    })  
                }
                return res.status(200).send({
                    status: "Success",
                    product: rows
                });        
            });
        },
    //--Información para crear plantilla de productos--//
    showpp: (req, res) => {
		mysqlConnection.query("select fcpr_codigo Codigo, fcpr_nombre Nombre, fcpr_descripcion Descripción, fcpr_cant_min Cant_Minima, fcpr_precio_costo Precio_Costo, fcpr_precio_venta Precio_Venta, fcca_id Cod_Categoria, fcun_id Cod_Unidad from fc_productos where fcpr_id=1;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar plantilla de productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    product: rows
                });
            }else{
                return res.status(200).send({
                    status: "Empty"
                }); 
            }    
        });
    },
    //--Información de todos los productos registrados--//
    showg: (req, res) => {
		mysqlConnection.query("SELECT p.*, IFNULL(p.fcpr_stock2,0) stock2, IF(p.fcpr_stock <= p.fcpr_cant_min, 'Si', 'No') min1, IF(p.fcpr_stock2 <= p.fcpr_cant_min, 'Si', 'No') min2, c.fcca_nombre categoria, u.fcun_nombre unidad FROM fc_productos p Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_unidades_medida u On p.fcun_id=u.fcun_id ORDER BY p.fcpr_nombre limit 20000;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        })
    },
    //--Información de todos los productos habilitados con stock al minimo--//
    showstm: (req, res) => {
		mysqlConnection.query("Select p.fcpr_codigo Codigo, p.fcpr_nombre Nombre, p.fcpr_cant_min Cantidad_Minima, p.fcpr_stock Stock, c.fcca_nombre Categoria From fc_productos p Inner Join fc_categorias c On p.fcca_id=c.fcca_id Where p.fcpr_stock <= p.fcpr_cant_min and p.fcpr_estado='Habilitado' and p.fcpr_cant_min > 0 Order By p.fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    },
    showtphd: (req, res) => {
        //--Total de productos habilitados--//
		mysqlConnection.query("Select count(*) total From fc_productos Where fcpr_estado='Habilitado';", (error, totph)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar total productos habilitados!"
                });  
            }
            //--Total de productos inahabilitados--//
            mysqlConnection.query("Select count(*) total From fc_productos Where fcpr_estado='Deshabilitado';", (error, totpd)=>{
                if(error){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al listar total productos inhabilitados!"
                    });  
                }
                return res.status(200).send({
                    status: "Success",
                    producth: totph[0].total,
                    productd: totpd[0].total
                });
            });        
        });
    },
    //--Información de todos los productos registrados en kardex--//
    showkx: (req, res) => {
        const params = req.body;
        const {fechai, fechaf, fcpr_id, filtro, idsuc} = params;
        let query="";

        if(filtro == 'All'){
            /**Todos los productos */
            query=`
            SELECT ROW_NUMBER() OVER (ORDER BY fckx_id) AS 'NO', 
            case when k.fckx_tipo = 'Venta' then (select fcvta_id from fc_det_ventas where fcdv_id=k.fckx_id_trc limit 1) when k.fckx_tipo = 'Compra' then (select fccp_id from fc_det_compras where fcdc_id=k.fckx_id_trc limit 1) else (select fcaj_id from fc_ajustes_inventario where fcaj_id=k.fckx_id_trc) end 'N_FACTURA', 
            case when k.fckx_tipo = 'Venta' then (select c.fccl_nombre_completo from fc_det_ventas d inner join fc_ventas v on d.fcvta_id=v.fcvta_id inner join fc_clientes c on c.fccl_id=v.fccl_id where d.fcdv_id=k.fckx_id_trc limit 1) when k.fckx_tipo = 'Compra' then (select p.fcpv_nombre from fc_det_compras d inner join fc_compras c on d.fccp_id=c.fccp_id inner join fc_proveedores p on c.fcpv_id=p.fcpv_id where d.fcdc_id=k.fckx_id_trc limit 1) else 'TOLMAR' end 'CLIENTE_PROVEEDOR', 
            DATE_FORMAT(k.fckx_fecha, '%d-%m-%Y') 'FECHA_MOV', k.fckx_tipo TIPO, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, k.fckx_cantidad CANT, k.fckx_precio_costo PRECIO_COSTO, k.fckx_precio_venta PRECIO_VENTA, u.fcus_nombre USUARIO FROM fc_kardex k Inner Join fc_productos p On k.fcpr_id=p.fcpr_id Inner Join fc_almacenes a On k.fcal_id=a.fcal_id inner join fc_usuarios u on u.fcus_id=k.fcus_id Where a.fcsu_id=`+idsuc+` and date(k.fckx_fecha) Between date('`+fechai+`') and date('`+fechaf+`') ORDER BY k.fckx_fecha desc LIMIT 50000;
            `
        }else{
            /**Proucto específico */
            query=`
            SELECT ROW_NUMBER() OVER (ORDER BY fckx_id) AS 'NO', 
            case when k.fckx_tipo = 'Venta' then (select fcvta_id from fc_det_ventas where fcdv_id=k.fckx_id_trc limit 1) when k.fckx_tipo = 'Compra' then (select fccp_id from fc_det_compras where fcdc_id=k.fckx_id_trc limit 1) else (select fcaj_id from fc_ajustes_inventario where fcaj_id=k.fckx_id_trc) end 'N_FACTURA', 
            case when k.fckx_tipo = 'Venta' then (select c.fccl_nombre_completo from fc_det_ventas d inner join fc_ventas v on d.fcvta_id=v.fcvta_id inner join fc_clientes c on c.fccl_id=v.fccl_id where d.fcdv_id=k.fckx_id_trc limit 1) when k.fckx_tipo = 'Compra' then (select p.fcpv_nombre from fc_det_compras d inner join fc_compras c on d.fccp_id=c.fccp_id inner join fc_proveedores p on c.fcpv_id=p.fcpv_id where d.fcdc_id=k.fckx_id_trc limit 1) else 'TOLMAR' end 'CLIENTE_PROVEEDOR', 
            DATE_FORMAT(k.fckx_fecha, '%d-%m-%Y') 'FECHA_MOV', k.fckx_tipo TIPO, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, k.fckx_cantidad CANT, k.fckx_precio_costo PRECIO_COSTO, k.fckx_precio_venta PRECIO_VENTA, u.fcus_nombre USUARIO FROM fc_kardex k Inner Join fc_productos p On k.fcpr_id=p.fcpr_id Inner Join fc_almacenes a On k.fcal_id=a.fcal_id inner join fc_usuarios u on u.fcus_id=k.fcus_id Where a.fcsu_id=`+idsuc+` and date(k.fckx_fecha) Between date('`+fechai+`') and date('`+fechaf+`') and k.fcpr_id=`+fcpr_id+` ORDER BY k.fckx_fecha desc LIMIT 50000;
            `
        }
        //console.log('query: ' + query)
		mysqlConnection.query(query, (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar kardex de productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows
                });
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }         
        });
    }, 
    //--Información de todos los productos excluidos para aplicar rebaja/descuento--//
    showproexds: (req, res) => {
		mysqlConnection.query("SELECT fcpr_id id FROM fc_productos_exc_descuento;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos excluidos de descuento!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                product: rows
            });        
        })
    },
    //--Actualizar valores de tabla de precios de un producto--//
    uptprecpro: (req, res) => {
        //-- Recoger los parámetros de la petición
        const params = req.body;
        const {fcdp_id, fcdp_valor, fcdp_estado, fcdp_mayorista, fcdp_totuni} = params;
        const query = `
                UPDATE fc_det_precios SET fcdp_valor=?, fcdp_estado=?, fcdp_mayorista=?, fcdp_totuni=?, fcdp_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) WHERE fcdp_id=?;
            `;
            //--Actualizar información del producto--//
            mysqlConnection.query(query, [fcdp_valor, fcdp_estado, fcdp_mayorista, fcdp_totuni, fcdp_id], (err, rowut)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al actualizar tabla de precios de producto!",
                        error: err
                    })  
                }
                console.log('todo ok')
                return res.status(200).send({
                    status: "Success",
                    message: "Se actualizó tabla de precios de producto correctamente!"
                });
            });
    },
    //--Consultar tabla de precios por producto
    showprecp: (req, res) => { 
        let idprod = req.params.id;
		mysqlConnection.query("select d.fcdp_id idtp, d.fcdp_valor valor, u.fcun_nombre unidad, d.fcdp_estado estado, d.fcdp_mayorista mayorista, d.fcdp_totuni totuni, u.fcun_id id, p.fcpr_isv visv from fc_det_precios d Inner Join fc_unidades_medida u On d.fcun_id=u.fcun_id inner join fc_productos p on p.fcpr_id=d.fcpr_id where d.fcpr_id="+idprod+" order by u.fcun_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar tabla de precios de productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }      
        })
    },
    //--Consultar productos que hayan tenido al menos un movimiento en sistema
    showprokx: (req, res) => {
        let idprod = req.params.id;
		mysqlConnection.query("SELECT DISTINCT p.fcpr_id id, concat(p.fcpr_codigo, ' - ', p.fcpr_nombre) nombre From fc_productos p inner join fc_kardex k on k.fcpr_id=p.fcpr_id order by fcpr_nombre;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos con movimiento en kardex!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                });
            }      
        });
    },
    showima: (req, res) => {
        let codpro = req.params.id, imgname='product.jpg';
        mysqlConnection.query("SELECT fcpr_icon icon FROM fc_productos WHERE fcpr_id = "+codpro+";", (err, product)=>{
            if(err){
                console.log(err)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar producto específico!"
                })  
            }

            //--Validar si encuentra producto--
            if (product.length > 0) {
                imgname = product[0].icon;
            }

            const pathImage = path.resolve(`./uploads/products/${imgname}`);
            
            if(fs.existsSync(pathImage)){
                return res.sendFile(pathImage)
            }else{
                return res.status(200).send({
                    status: "Empty",
                    message: "No Existe avatar ni imagen de producto"
                });
            }
        });
    },
    upimg: (req, res) => {       
        let idprod  = req.body._id;
        let idImage    = req.body._ide;
        let fileImage  = req.files['imagePerfil'];
        
        //--Cambiar nombre de imagen subida al servidor con el numero de identidad del usuario--//
        if(fileImage){
            console.log('idImage: ' + idImage)
            console.log('idprod: ' + idprod)
            var nameIcon = saveImage(idImage, fileImage)
        }else{
            console.log('no hay imagen!')
        }
        console.log('name icon> ' + nameIcon)
        mysqlConnection.query('Update fc_productos Set fcpr_icon=? Where fcpr_id=?;',[nameIcon, idprod], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al actualizar imagen de producto.",
                    error: err
                })  
            }   
            return res.status(200).send({
                status: "Success",
                message: "Se actualizó la imagen de producto correctamente!"
            });
        });
    },
    showpla: (req, res) => {
		mysqlConnection.query("select fcpr_id idp, almacen almc, cantidad cant from plantilla limit 5;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar productos en plantilla!"
                })  
            }
            rows.forEach((pro) => {
                mysqlConnection.query("Select fcpa_cantidad cantp From fc_det_prod_almacen Where fcpr_id = "+pro.idp+" and fcal_id="+pro.almc, (error, rowsd)=>{
                    if(error){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al listar producto especifico!"
                        })  
                    }

                    let cantpro = rowsd[0].cantp;
                    if(cantpro <= 0){
                        console.log('IDP: ' + pro.idp + " > cantidad: " + pro.cant)
                    }
                });
            });
            
            return res.status(200).send({
                status: "Success"
            });        
        })
    },
    //--Listar reporte de inventario--
    showrpinv: (req, res) => {
        const params = req.body;
        let query = ``;

        //-- Crear objeto de venta
        const {division, categoria, almacen, producto, fcds_id, fcca_id, fcal_id, fcpr_id, idsuc} = params;

        if(division == "All"){
            //--Todas las divisiones
            if(categoria == "All"){
                //--Todas las categorias
                if(almacen == "All"){
                    //--Todos los almacenes
                    if(producto == "All"){
                    //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }else{
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }
                }else{
                    //--Almacen específico
                    if(producto == "All"){
                        //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }else{
                        //--Producto específico
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }
                }
            }else{
                //--Categoría específica
                if(almacen == "All"){
                    //--Todos los almacenes
                        if(producto == "All"){
                        //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where p.fcca_id=`+fcca_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }else{
                        //--Producto específico
                            query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and p.fcca_id=`+fcca_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }
                }else{
                    //--Almacen específico
                    if(producto == "All"){
                        //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where p.fcca_id=`+fcca_id+` and d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }else{
                        //--Producto específico
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and p.fcca_id=`+fcca_id+` and d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }
                }
            }
        }else{
            //--División específica
            if(categoria == "All"){
                //--Todas las categorias
                if(almacen == "All"){
                    //--Todos los almacenes
                    if(producto == "All"){
                        //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where s.fcds_id=`+fcds_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }else{
                        //--Producto específico
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and s.fcds_id=`+fcds_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }
                }else{
                    //--Almacen específico
                    if(producto == "All"){
                        //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where s.fcds_id=`+fcds_id+` and d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                        }else{
                        //--Producto específico
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and s.fcds_id=`+fcds_id+` and d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                        }
                }
            }else{
                //--Categoría específica
                if(almacen == "All"){
                    //--Todos los almacenes
                    if(producto == "All"){
                        //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where s.fcds_id=`+fcds_id+` and p.fcca_id=`+fcca_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }else{
                        //--Producto específico
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and s.fcds_id=`+fcds_id+` and p.fcca_id=`+fcca_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }
                }else{
                    //--Almacen específico
                    if(producto == "All"){
                        //--Todos los productos
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where s.fcds_id=`+fcds_id+` and p.fcca_id=`+fcca_id+` and d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }else{
                        //--Producto específico
                        query = `Select d.fcpr_id ID, p.fcpr_codigo CODIGO, p.fcpr_nombre DESCRIPCION, c.fcca_nombre CATEGORIA, s.fcds_nombre DIVISION, p.fcpr_stock STOCK_GENERAL, d.fcpa_cantidad CANT_ALMACEN, a.fcal_nombre ALMACEN,  p.fcpr_cant_min CANT_MINIMA, p.fcpr_precio_costo PRECIO_COSTO, p.fcpr_precio_venta PRECIO_VENTA, p.fcpr_estado ESTADO, (SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra' order by fckx_fecha desc limit 1) ULTIMA_COMPRA, IFNULL((SELECT DATE_FORMAT(fckx_fecha, '%d-%m-%Y') FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Venta' order by fckx_fecha desc limit 1
                                ),'--') ULTIMA_VENTA From fc_det_prod_almacen d Inner Join fc_productos p On d.fcpr_id=p.fcpr_id Inner Join fc_categorias c On p.fcca_id=c.fcca_id Inner Join fc_divisiones s On c.fcds_id=s.fcds_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where d.fcpr_id=`+fcpr_id+` and s.fcds_id=`+fcds_id+` and p.fcca_id=`+fcca_id+` and d.fcal_id=`+fcal_id+` and a.fcsu_id=`+idsuc+` and d.fcpr_id In (SELECT fcpr_id FROM fc_kardex where fcpr_id=d.fcpr_id and fckx_tipo='Compra') Order by p.fcpr_nombre;`;
                    }
                }
            }
        }
        mysqlConnection.query(query, (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar reporte de productos!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    product: rows
                }); 
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    }
}

function saveImage(namef, file){
    let noriginal = file[0].originalname;
    console.log('original name: ' + noriginal)
    let extFile = noriginal.toString().split('.').pop();
    console.log('ext file: ' + extFile)
    let newname = namef+'.'+extFile;
    console.log('nw name: ' + newname)
    const newPath = `./uploads/products/${newname}`;
    fs.renameSync(file[0].path, newPath);
    return newname;
}

module.exports = controller;